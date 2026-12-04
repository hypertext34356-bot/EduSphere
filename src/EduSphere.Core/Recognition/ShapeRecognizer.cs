using EduSphere.Core.Documents;
using EduSphere.Core.Geometry;
using EduSphere.Core.Ink;

namespace EduSphere.Core.Recognition;

public enum ShapeKind { Line, Circle, Triangle, Rectangle, Quadrilateral }

public sealed record RecognizedShape(ShapeKind Kind, BoardObject Shape);

/// <summary>Rule-based recognition of a single stroke.</summary>
public static class ShapeRecognizer
{
    private const int SampleCount = 128;

    public static RecognizedShape? Recognize(StrokeObject stroke)
    {
        ArgumentNullException.ThrowIfNull(stroke);

        var points = stroke.Points.Select(stroke.Transform.Apply).ToArray();
        double length = PathLength(points);
        if (points.Length < 2 || length < 20)
            return null;

        var chord = new LineSegment2D(points[0], points[^1]);

        if (length <= chord.Length * 1.15 &&
            points.All(p => chord.DistanceTo(p) <= chord.Length * 0.05))
        {
            return new(ShapeKind.Line, new LineObject(chord));
        }

        // Anything else must be roughly closed.
        if (chord.Length > length * 0.15)
            return null;

        var samples = Resample(points, length);

        return TryCircle(samples) ?? TryPolygon(samples);
    }

    private static RecognizedShape? TryCircle(Vector2D[] samples)
    {
        var center = Average(samples);
        var radii = samples.Select(center.DistanceTo).ToArray();
        double mean = radii.Average();
        double deviation = Math.Sqrt(radii.Average(r => (r - mean) * (r - mean)));

        if (mean < 1e-9 || deviation / mean > 0.06)
            return null;

        return new(ShapeKind.Circle, new CircleObject(new Circle2D(center, mean)));
    }

    private static RecognizedShape? TryPolygon(Vector2D[] samples)
    {
        // Start at the farthest point (a corner), wherever the user began.
        var center = Average(samples);
        int start = Enumerable.Range(0, samples.Length)
            .MaxBy(i => center.DistanceTo(samples[i]));

        List<Vector2D> loop = [.. samples[start..], .. samples[..start], samples[start]];
        double tolerance = BoundingBox2D.FromPoints(samples) is var box
            ? new Vector2D(box.Width, box.Height).Length * 0.05
            : 0;

        var corners = StrokeProcessor.Simplify(loop, tolerance).SkipLast(1).ToArray();

        return corners.Length switch
        {
            3 => Polygon(ShapeKind.Triangle, corners),
            4 when HasRightAngles(corners) =>
                Polygon(ShapeKind.Rectangle, PerfectRectangle(corners)),
            4 => Polygon(ShapeKind.Quadrilateral, corners),
            _ => null
        };
    }

    private static RecognizedShape Polygon(ShapeKind kind, Vector2D[] corners) =>
        new(kind, new PolygonObject(new Polygon2D(corners)));

    private static bool HasRightAngles(Vector2D[] c) =>
        Enumerable.Range(0, 4).All(i =>
        {
            var a = c[(i + 3) % 4] - c[i];
            var b = c[(i + 1) % 4] - c[i];
            return Math.Abs(a.Dot(b)) <= 0.26 * a.Length * b.Length;
        });

    private static Vector2D[] PerfectRectangle(Vector2D[] c)
    {
        var center = Average(c);
        var side = (c[1] - c[0]) + (c[2] - c[3]);
        double angle = Math.Atan2(side.Y, side.X);

        // Straighten rectangles that are within 7 degrees of level.
        double level = Math.Round(angle / (Math.PI / 2)) * (Math.PI / 2);
        if (Math.Abs(angle - level) < 7 * Math.PI / 180)
            angle = level;

        var u = new Vector2D(Math.Cos(angle), Math.Sin(angle));
        var v = new Vector2D(-u.Y, u.X);
        var w = u * c.Average(p => Math.Abs((p - center).Dot(u)));
        var h = v * c.Average(p => Math.Abs((p - center).Dot(v)));

        return [center - w - h, center + w - h, center + w + h, center - w + h];
    }

    private static Vector2D Average(Vector2D[] points) =>
        new(points.Average(p => p.X), points.Average(p => p.Y));

    private static double PathLength(Vector2D[] points) =>
        Enumerable.Range(1, Math.Max(0, points.Length - 1))
            .Sum(i => points[i - 1].DistanceTo(points[i]));

    /// <summary>Spaces points evenly, so drawing speed does not matter.</summary>
    private static Vector2D[] Resample(Vector2D[] points, double length)
    {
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