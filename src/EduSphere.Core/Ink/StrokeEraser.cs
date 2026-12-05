using EduSphere.Core.Documents;
using EduSphere.Core.Geometry;

namespace EduSphere.Core.Ink;

public static class StrokeEraser
{
    /// <summary>
    /// Returns null if the stroke was not touched. Otherwise returns
    /// the pieces that remain (an empty list if nothing remains).
    /// </summary>
    public static IReadOnlyList<StrokeObject>? Erase(
        StrokeObject stroke, Vector2D center, double radius)
    {
        ArgumentNullException.ThrowIfNull(stroke);
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(radius);

        var points = stroke.Points.Select(stroke.Transform.Apply).ToArray();
        var circle = new Circle2D(center, radius + stroke.Width / 2);

        if (points.All(p => p.DistanceTo(points[0]) < 1e-9))
            return circle.Contains(points[0]) ? [] : null;

        var pieces = new List<StrokeObject>();
        var current = new List<Vector2D>();
        bool erased = false;

        for (int i = 0; i < points.Length - 1; i++)
        {
            var segment = new LineSegment2D(points[i], points[i + 1]);
            List<Vector2D> cuts = [segment.Start, .. circle.Intersect(segment), segment.End];

            for (int j = 0; j < cuts.Count - 1; j++)
            {
                var part = new LineSegment2D(cuts[j], cuts[j + 1]);
                if (part.Length < 1e-9)
                    continue;

                if (center.DistanceTo(part.Midpoint) < circle.Radius - 1e-9)
                {
                    erased = true;
                    Flush();
                    continue;
                }

                if (current.Count == 0)
                    current.Add(part.Start);
                current.Add(part.End);
            }
        }

        Flush();
        return erased ? pieces : null;

        void Flush()
        {
            if (current.Count >= 2)
                pieces.Add(new StrokeObject(current, stroke.Width));
                pieces.Add(new StrokeObject(current, stroke.Width) { Colour = stroke.Colour });
            current.Clear();
        }
    }
}