using EduSphere.Core.Documents;
using EduSphere.Core.Geometry;

namespace EduSphere.Core.Ink;

public static class AreaEraser
{
    /// <summary>
    /// Returns the objects left after dragging the eraser along a path,
    /// or null if nothing was touched.
    /// </summary>
    public static IReadOnlyList<BoardObject>? Erase(
        IReadOnlyList<BoardObject> objects, IReadOnlyList<Vector2D> path, double radius)
    {
        ArgumentNullException.ThrowIfNull(objects);
        ArgumentNullException.ThrowIfNull(path);

        if (radius < 1 || radius > 200)
            throw new ArgumentOutOfRangeException(nameof(radius));
        if (path.Count == 0 || path.Count > 10_000)
            throw new ArgumentException("The eraser path has an invalid size.", nameof(path));

        double length = Enumerable.Range(1, path.Count - 1)
            .Sum(i => path[i - 1].DistanceTo(path[i]));
        if (!(length <= 1_000_000))
            throw new ArgumentException("The eraser path is too long.", nameof(path));

        var current = objects.ToList();
        bool changed = false;

        foreach (var center in Densify(path, radius / 2))
        {
            for (int i = current.Count - 1; i >= 0; i--)
            {
                if (current[i] is StrokeObject stroke)
                {
                    if (!Near(stroke.Bounds, center, radius + stroke.Width / 2))
                        continue;

                    var pieces = StrokeEraser.Erase(stroke, center, radius);
                    if (pieces is null)
                        continue;

                    current.RemoveAt(i);
                    current.InsertRange(i, pieces);
                    changed = true;
                }
                else if (Touches(current[i], center, radius))
                {
                    current.RemoveAt(i);
                    changed = true;
                }
            }
        }

        return changed ? current : null;
    }

    /// <summary>Fills the gaps left by a fast drag.</summary>
    private static IEnumerable<Vector2D> Densify(IReadOnlyList<Vector2D> path, double spacing)
    {
        yield return path[0];

        for (int i = 1; i < path.Count; i++)
        {
            var from = path[i - 1];
            var step = path[i] - from;
            int count = Math.Max(1, (int)Math.Ceiling(step.Length / spacing));

            for (int j = 1; j <= count; j++)
                yield return from + step * ((double)j / count);
        }
    }

    private static bool Near(BoundingBox2D box, Vector2D p, double margin) =>
        p.X >= box.Min.X - margin && p.X <= box.Max.X + margin &&
        p.Y >= box.Min.Y - margin && p.Y <= box.Max.Y + margin;

    /// <summary>Shapes are touched on their outline, text anywhere in its box.</summary>
    private static bool Touches(BoardObject item, Vector2D center, double radius)
    {
        Vector2D[] outline = item switch
        {
            LineObject l => [l.Line.Start, l.Line.End],
            PolygonObject p => [.. p.Polygon.Vertices, p.Polygon.Vertices[0]],
            CircleObject c => Enumerable.Range(0, 91)
                .Select(i => 2 * Math.PI * i / 90)
                .Select(a => c.Circle.Center +
                    new Vector2D(Math.Cos(a), Math.Sin(a)) * c.Circle.Radius)
                .ToArray(),
            _ => []
        };

        if (outline.Length == 0)
            return Near(item.Bounds, center, radius);

        var points = outline.Select(item.Transform.Apply).ToArray();

        return Enumerable.Range(1, points.Length - 1).Any(i =>
            new LineSegment2D(points[i - 1], points[i]).DistanceTo(center) <= radius);
    }
}