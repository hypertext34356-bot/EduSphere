using EduSphere.Core.Documents;
using EduSphere.Core.Geometry;

namespace EduSphere.Core.Recognition;

public enum ShapeKind { Line, Circle, Ellipse, Triangle, Rectangle, Quadrilateral }

public sealed record RecognizedShape(ShapeKind Kind, BoardObject Shape);

/// <summary>Fits several shapes to a stroke and keeps the closest one.</summary>
public static class ShapeRecognizer
{
    private const int SampleCount = 64;
    private const double MaxError = 0.055;
    private const double QuadrilateralPenalty = 0.012;

    private sealed record Candidate(
        ShapeKind Kind, BoardObject Shape, Vector2D[] Outline, double Penalty = 0);

    public static RecognizedShape? Recognize(StrokeObject stroke)
    {
        ArgumentNullException.ThrowIfNull(stroke);

        var points = stroke.Points.Select(stroke.Transform.Apply).ToArray();
        if (points.Length < 2 || Diagonal(points) < 15)
            return null;

        var samples = Resample(points);

        var chord = new LineSegment2D(points[0], points[^1]);
        if (PathLength(samples) <= chord.Length * 1.2 &&
            samples.All(p => chord.DistanceTo(p) <= chord.Length * 0.08))
        {
            return new(ShapeKind.Line, new LineObject(Straighten(chord)));
        }

        var loop = CloseLoop(samples);
        if (loop is null)
            return null;

        double size = Diagonal(loop);

        var best = new[]
            {
                FitEllipse(loop), FitRectangle(loop),
                FitTriangle(loop), FitQuadrilateral(loop)
            }
            .OfType<Candidate>()
            .Select(c => (Candidate: c, Score: Error(loop, c.Outline) / size + c.Penalty))
            .OrderBy(x => x.Score)
            .FirstOrDefault();

        return best.Candidate is { } match && best.Score <= MaxError
            ? new(match.Kind, match.Shape)
            : null;
    }

    /// <summary>Trims overshooting ends. Returns null if the stroke is open.</summary>
    private static Vector2D[]? CloseLoop(Vector2D[] s)
    {
        int window = s.Length / 5;

        for (int i = 0; i < window; i++)
        {
            for (int j = s.Length - 2; j >= s.Length - 1 - window; j--)
            {
                var head = new LineSegment2D(s[i], s[i + 1]);
                var tail = new LineSegment2D(s[j], s[j + 1]);

                if (head.TryIntersect(tail, out var hit))
                    return Resample([hit, .. s[(i + 1)..(j + 1)], hit]);
            }
        }

        if (s[0].DistanceTo(s[^1]) > Diagonal(s) * 0.25)
            return null;

        return Resample([.. s, s[0]]);
    }

    private static Candidate? FitEllipse(Vector2D[] s)
    {
        var mean = Average(s);
        double xx = s.Average(p => (p.X - mean.X) * (p.X - mean.X));
        double yy = s.Average(p => (p.Y - mean.Y) * (p.Y - mean.Y));
        double xy = s.Average(p => (p.X - mean.X) * (p.Y - mean.Y));
        double angle = Snap(0.5 * Math.Atan2(2 * xy, xx - yy), 10);

        var local = s.Select(Transform2D.Rotation(-angle).Apply).ToArray();
        var box = BoundingBox2D.FromPoints(local);
        double a = box.Width / 2;
        double b = box.Height / 2;

        if (a < 1 || b < 1)
            return null;

        // Adjust the size so the curve runs through the middle of the sketch.
        double scale = local.Average(p =>
        {
            var d = p - box.Center;
            return Math.Sqrt(d.X * d.X / (a * a) + d.Y * d.Y / (b * b));
        });
        a *= scale;
        b *= scale;

        var center = Transform2D.Rotation(angle).Apply(box.Center);
        bool round = Math.Min(a, b) / Math.Max(a, b) >= 0.85;

        var circle = new CircleObject(
            new Circle2D(center, round ? (a + b) / 2 : a));

        if (!round)
        {
            circle.Transform = Transform2D.Translation(center * -1)
                .Then(Transform2D.Scaling(1, b / a))
                .Then(Transform2D.Rotation(angle))
                .Then(Transform2D.Translation(center));
        }

        var outline = Enumerable.Range(0, SampleCount)
            .Select(i => 2 * Math.PI * i / SampleCount)
            .Select(t => circle.Circle.Center +
                new Vector2D(Math.Cos(t), Math.Sin(t)) * circle.Circle.Radius)
            .Select(circle.Transform.Apply)
            .ToArray();

        return new Candidate(
            round ? ShapeKind.Circle : ShapeKind.Ellipse, circle, outline);
    }

    private static Candidate? FitRectangle(Vector2D[] s)
    {
        // Find the angle that gives the smallest enclosing box.
        double angle = Enumerable.Range(0, 90)
            .Select(d => d * Math.PI / 180)
            .MinBy(a =>
            {
                var box = BoundingBox2D.FromPoints(
                    s.Select(Transform2D.Rotation(-a).Apply));
                return box.Width * box.Height;
            });

        if (angle > Math.PI / 4)
            angle -= Math.PI / 2;
        angle = Snap(angle, 8);

        var local = s.Select(Transform2D.Rotation(-angle).Apply).ToArray();
        var (left, right) = Sides(local.Select(p => p.X).ToArray());
        var (top, bottom) = Sides(local.Select(p => p.Y).ToArray());

        double w = right - left;
        double h = bottom - top;
        if (w < 1 || h < 1)
            return null;

        // Make near-squares exact.
        if (Math.Abs(w - h) < 0.08 * Math.Max(w, h))
        {
            double side = (w + h) / 2;
            double cx = (left + right) / 2;
            double cy = (top + bottom) / 2;
            (left, right, top, bottom) =
                (cx - side / 2, cx + side / 2, cy - side / 2, cy + side / 2);
        }

        var corners = new Vector2D[]
        {
            new(left, top), new(right, top), new(right, bottom), new(left, bottom)
        };

        return Polygon(ShapeKind.Rectangle,
            corners.Select(Transform2D.Rotation(angle).Apply).ToArray());
    }

    /// <summary>The typical position of the two opposite sides.</summary>
    private static (double Low, double High) Sides(double[] values)
    {
        double min = values.Min();
        double max = values.Max();
        double band = (max - min) * 0.15;

        return (
            Median(values.Where(v => v <= min + band)),
            Median(values.Where(v => v >= max - band)));
    }

    private static double Median(IEnumerable<double> values)
    {
        var sorted = values.Order().ToArray();
        return sorted[sorted.Length / 2];
    }

    private static Candidate FitTriangle(Vector2D[] s)
    {
        double best = -1;
        Vector2D[] corners = [];

        for (int i = 0; i < s.Length; i++)
            for (int j = i + 1; j < s.Length; j++)
                for (int k = j + 1; k < s.Length; k++)
                {
                    double area = Math.Abs((s[j] - s[i]).Cross(s[k] - s[i]));
                    if (area > best)
                    {
                        best = area;
                        corners = [s[i], s[j], s[k]];
                    }
                }

        return Polygon(ShapeKind.Triangle, corners);
    }

    private static Candidate? FitQuadrilateral(Vector2D[] s)
    {
        double best = -1;
        Vector2D[] corners = [];

        // Try each diagonal with the farthest point on either side of it.
        for (int i = 0; i < s.Length; i++)
            for (int j = i + 2; j < s.Length; j++)
            {
                var diagonal = s[j] - s[i];
                double first = 0, second = 0;
                int k = -1, l = -1;

                for (int m = 0; m < s.Length; m++)
                {
                    double area = Math.Abs(diagonal.Cross(s[m] - s[i]));

                    if (m > i && m < j && area > first)
                        (first, k) = (area, m);
                    else if ((m < i || m > j) && area > second)
                        (second, l) = (area, m);
                }

                if (k >= 0 && l >= 0 && first + second > best)
                {
                    best = first + second;
                    corners = [s[i], s[k], s[j], s[l]];
                }
            }

        if (corners.Length != 4 || HasFlatCorner(corners))
            return null;

        return Polygon(ShapeKind.Quadrilateral, corners, QuadrilateralPenalty);
    }

    private static bool HasFlatCorner(Vector2D[] c) =>
        Enumerable.Range(0, 4).Any(i =>
        {
            var a = c[(i + 3) % 4] - c[i];
            var b = c[(i + 1) % 4] - c[i];
            return a.Dot(b) <= -0.94 * a.Length * b.Length;
        });

    private static Candidate Polygon(
        ShapeKind kind, Vector2D[] corners, double penalty = 0) =>
        new(kind, new PolygonObject(new Polygon2D(corners)),
            Resample([.. corners, corners[0]]), penalty);

    /// <summary>Average gap in both directions between sketch and shape.</summary>
    private static double Error(Vector2D[] sketch, Vector2D[] outline) =>
        (MeanDistance(sketch, outline) + MeanDistance(outline, sketch)) / 2;

    private static double MeanDistance(Vector2D[] from, Vector2D[] to) =>
        from.Average(p => Enumerable.Range(0, to.Length)
            .Min(i => new LineSegment2D(to[i], to[(i + 1) % to.Length]).DistanceTo(p)));

    private static LineSegment2D Straighten(LineSegment2D line)
    {
        var d = line.End - line.Start;
        var mid = line.Midpoint;
        double limit = Math.Tan(5 * Math.PI / 180);

        if (Math.Abs(d.Y) <= Math.Abs(d.X) * limit)
            return new(new(line.Start.X, mid.Y), new(line.End.X, mid.Y));

        if (Math.Abs(d.X) <= Math.Abs(d.Y) * limit)
            return new(new(mid.X, line.Start.Y), new(mid.X, line.End.Y));

        return line;
    }

    /// <summary>Snaps to level or upright when within the given degrees.</summary>
    private static double Snap(double angle, double degrees)
    {
        double level = Math.Round(angle / (Math.PI / 2)) * (Math.PI / 2);
        return Math.Abs(angle - level) < degrees * Math.PI / 180 ? level : angle;
    }

    private static double Diagonal(Vector2D[] points)
    {
        var box = BoundingBox2D.FromPoints(points);
        return new Vector2D(box.Width, box.Height).Length;
    }

    private static Vector2D Average(Vector2D[] points) =>
        new(points.Average(p => p.X), points.Average(p => p.Y));

    private static double PathLength(Vector2D[] points) =>
        Enumerable.Range(1, points.Length - 1)
            .Sum(i => points[i - 1].DistanceTo(points[i]));

    /// <summary>Spaces points evenly, so drawing speed does not matter.</summary>
    private static Vector2D[] Resample(Vector2D[] points)
    {
        double length = PathLength(points);
        var result = new Vector2D[SampleCount];
        int segment = 0;
        double covered = 0;

        for (int i = 0; i < SampleCount; i++)
        {
            double target = length * i / (SampleCount - 1);

            while (segment < points.Length - 2 &&
                   covered + points[segment].DistanceTo(points[segment + 1]) < target)
            {
                covered += points[segment].DistanceTo(points[segment + 1]);
                segment++;
            }

            var from = points[segment];
            var to = points[segment + 1];
            double size = from.DistanceTo(to);
            double t = size < 1e-12 ? 0 : Math.Clamp((target - covered) / size, 0, 1);
            result[i] = from + (to - from) * t;
        }

        return result;
    }
}