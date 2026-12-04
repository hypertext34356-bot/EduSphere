using EduSphere.Core.Geometry;
using EduSphere.Core.Mathematics;

namespace EduSphere.Core.Documents;

/// <summary>A plotted function. Unit is the board distance for 1 on an axis.</summary>
public sealed class GraphObject : BoardObject
{
    public GraphObject(
        MathExpression expression, Vector2D origin,
        double unit = 20, double range = 10, Guid? id = null)
        : base(id)
    {
        ArgumentNullException.ThrowIfNull(expression);

        if (!(unit > 0 && unit <= 500))
            throw new ArgumentOutOfRangeException(nameof(unit));
        if (!(range > 0 && range <= 1000))
            throw new ArgumentOutOfRangeException(nameof(range));

        Expression = expression;
        Origin = origin;
        Unit = unit;
        Range = range;
    }

    public MathExpression Expression { get; }
    public Vector2D Origin { get; }
    public double Unit { get; }
    public double Range { get; }

    public override BoundingBox2D LocalBounds
    {
        get
        {
            var half = new Vector2D(Range * Unit, Range * Unit);
            return BoundingBox2D.FromPoints([Origin - half, Origin + half]);
        }
    }

    /// <summary>Curve pieces in board coordinates, where Y points down.</summary>
    public IReadOnlyList<IReadOnlyList<Vector2D>> Curves() =>
        GraphSampler.Sample(Expression, -Range, Range, -Range, Range, 600)
            .Select(piece => (IReadOnlyList<Vector2D>)piece
                .Select(p => Origin + new Vector2D(p.X * Unit, -p.Y * Unit))
                .ToArray())
            .ToArray();
}