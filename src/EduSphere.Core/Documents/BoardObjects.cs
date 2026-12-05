using EduSphere.Core.Geometry;

namespace EduSphere.Core.Documents;

/// <summary>
/// A freehand stroke made from an ordered sequence of board-space points.
/// Colour and thickness are inherited from <see cref="BoardObject"/>.
/// </summary>
public sealed class StrokeObject : BoardObject
{
    public const int MaxPoints = 50_000;

    private readonly Vector2D[] _points;
    private readonly IReadOnlyList<Vector2D> _readOnlyPoints;

    public StrokeObject(IEnumerable<Vector2D> points, double width = 2, Guid? id = null)
        : base(id)
    {
        ArgumentNullException.ThrowIfNull(points);

        _points = points.ToArray();

        if (_points.Length == 0)
            throw new ArgumentException(
                "A stroke needs at least one point.", nameof(points));

        if (_points.Length > MaxPoints)
            throw new ArgumentException(
                $"A stroke can have at most {MaxPoints} points.", nameof(points));

        Thickness = width; // Uses BoardObject's finite-value and range validation.
        _readOnlyPoints = Array.AsReadOnly(_points);
    }

    public IReadOnlyList<Vector2D> Points => _readOnlyPoints;

    /// <summary>Compatibility alias for the inherited thickness.</summary>
    public double Width => Thickness;

    public override BoundingBox2D LocalBounds =>
        BoundingBox2D.FromPoints(_points);
}

/// <summary>A straight line segment.</summary>
public sealed class LineObject : BoardObject
{
    public LineObject(LineSegment2D line, Guid? id = null)
        : base(id)
    {
        Line = line;
    }

    public LineSegment2D Line { get; }

    public override BoundingBox2D LocalBounds =>
        BoundingBox2D.FromPoints([Line.Start, Line.End]);
}

/// <summary>A circle.</summary>
public sealed class CircleObject : BoardObject
{
    public CircleObject(Circle2D circle, Guid? id = null)
        : base(id)
    {
        Circle = circle;
    }

    public Circle2D Circle { get; }

    public override BoundingBox2D LocalBounds => Circle.Bounds;
}

/// <summary>A polygon.</summary>
public sealed class PolygonObject : BoardObject
{
    public PolygonObject(Polygon2D polygon, Guid? id = null)
        : base(id)
    {
        Polygon = polygon;
    }

    public Polygon2D Polygon { get; }

    public override BoundingBox2D LocalBounds => Polygon.Bounds;
}

/// <summary>The UI measures the text and supplies its position and size.</summary>
public sealed class TextObject : BoardObject
{
    public TextObject(
        string text,
        Vector2D position,
        Vector2D size,
        Guid? id = null)
        : base(id)
    {
        ArgumentNullException.ThrowIfNull(text);

        Text = text;
        Position = position;
        Size = size;
    }

    public string Text { get; }
    public Vector2D Position { get; }
    public Vector2D Size { get; }

    public override BoundingBox2D LocalBounds =>
        BoundingBox2D.FromPoints([Position, Position + Size]);
}
