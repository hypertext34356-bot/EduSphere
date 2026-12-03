using EduSphere.Core.Geometry;

namespace EduSphere.Core.Documents;

public sealed class StrokeObject : BoardObject
{
    private readonly Vector2D[] _points;

    public StrokeObject(IEnumerable<Vector2D> points, double width = 2, Guid? id = null)
        : base(id)
    {
        ArgumentNullException.ThrowIfNull(points);
        _points = points.ToArray();

        if (_points.Length == 0)
            throw new ArgumentException("A stroke needs at least one point.", nameof(points));
        if (!double.IsFinite(width) || width <= 0)
            throw new ArgumentOutOfRangeException(nameof(width));

        Width = width;
    }

    public IReadOnlyList<Vector2D> Points => Array.AsReadOnly(_points);
    public double Width { get; }
    public override BoundingBox2D LocalBounds => BoundingBox2D.FromPoints(_points);
}

public sealed class LineObject(LineSegment2D line, Guid? id = null) : BoardObject(id)
{
    public LineSegment2D Line { get; } = line;

    public override BoundingBox2D LocalBounds =>
        BoundingBox2D.FromPoints([Line.Start, Line.End]);
}

public sealed class CircleObject(Circle2D circle, Guid? id = null) : BoardObject(id)
{
    public Circle2D Circle { get; } = circle;
    public override BoundingBox2D LocalBounds => Circle.Bounds;
}

public sealed class PolygonObject(Polygon2D polygon, Guid? id = null) : BoardObject(id)
{
    public Polygon2D Polygon { get; } = polygon;
    public override BoundingBox2D LocalBounds => Polygon.Bounds;
}

/// <summary>The UI measures the text and supplies its size.</summary>
public sealed class TextObject(string text, Vector2D position, Vector2D size, Guid? id = null)
    : BoardObject(id)
{
    public string Text { get; } = text;
    public Vector2D Position { get; } = position;
    public Vector2D Size { get; } = size;

    public override BoundingBox2D LocalBounds =>
        BoundingBox2D.FromPoints([Position, Position + Size]);
}