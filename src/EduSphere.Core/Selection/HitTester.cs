using EduSphere.Core.Documents;
using EduSphere.Core.Geometry;

namespace EduSphere.Core.Selection;

public static class HitTester
{
    private const int CircleSamples = 90;

    /// <summary>
    /// Returns the topmost visible object at the point, or null.
    /// Closed shapes can be picked anywhere inside them.
    /// </summary>
    public static BoardObject? HitTest(Page page, Vector2D point, double tolerance = 5)
    {
        ArgumentNullException.ThrowIfNull(page);
        ArgumentOutOfRangeException.ThrowIfNegative(tolerance);

        return page.Layers
            .Where(l => l.IsVisible)
            .Reverse()
            .SelectMany(l => l.Objects.Reverse())
            .FirstOrDefault(o => IsHit(o, point, tolerance));
    }

    /// <summary>Visible objects lying completely inside the area.</summary>
    public static IReadOnlyList<BoardObject> HitTestArea(Page page, BoundingBox2D area)
    {
        ArgumentNullException.ThrowIfNull(page);

        return page.Layers
            .Where(l => l.IsVisible)
            .SelectMany(l => l.Objects)
            .Where(o => Outline(o).Points.All(area.Contains))
            .ToList();
    }

    private static bool IsHit(BoardObject item, Vector2D point, double tolerance)
    {
        var (points, closed, padding) = Outline(item);
        double reach = tolerance + padding;

        if (points.Length == 1)
            return points[0].DistanceTo(point) <= reach;

        if (closed && new Polygon2D(points).Contains(point))
            return true;

        int segments = closed ? points.Length : points.Length - 1;

        return Enumerable.Range(0, segments).Any(i =>
            new LineSegment2D(points[i], points[(i + 1) % points.Length])
                .DistanceTo(point) <= reach);
    }

    /// <summary>The object's shape in board coordinates.</summary>
    private static (Vector2D[] Points, bool Closed, double Padding) Outline(BoardObject item)
    {
        var (local, closed, padding) = item switch
        {
            StrokeObject s => (s.Points.ToArray(), false, s.Width / 2),
            LineObject l => (new[] { l.Line.Start, l.Line.End }, false, 0.0),
            CircleObject c => (SampleCircle(c.Circle), true, 0.0),
            PolygonObject p => (p.Polygon.Vertices.ToArray(), true, 0.0),
            _ => (Corners(item.LocalBounds), true, 0.0)
        };

        return (local.Select(item.Transform.Apply).ToArray(), closed, padding);
    }

    private static Vector2D[] SampleCircle(Circle2D circle) =>
        Enumerable.Range(0, CircleSamples)
            .Select(i => 2 * Math.PI * i / CircleSamples)
            .Select(a => circle.Center +
                new Vector2D(Math.Cos(a), Math.Sin(a)) * circle.Radius)
            .ToArray();

    private static Vector2D[] Corners(BoundingBox2D box) =>
    [
        box.Min,
        new Vector2D(box.Max.X, box.Min.Y),
        box.Max,
        new Vector2D(box.Min.X, box.Max.Y)
    ];
}