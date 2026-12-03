namespace EduSphere.Core.Geometry;

/// <summary>A simple (non self-crossing) closed polygon.</summary>
public sealed class Polygon2D
{
    private readonly Vector2D[] _vertices;

    public Polygon2D(IEnumerable<Vector2D> vertices)
    {
        ArgumentNullException.ThrowIfNull(vertices);
        _vertices = vertices.ToArray();

        if (_vertices.Length < 3)
            throw new ArgumentException("A polygon needs at least 3 vertices.", nameof(vertices));
    }

    public IReadOnlyList<Vector2D> Vertices => Array.AsReadOnly(_vertices);

    public IEnumerable<LineSegment2D> Edges =>
        _vertices.Select((v, i) => new LineSegment2D(v, _vertices[(i + 1) % _vertices.Length]));

    public double SignedArea => Edges.Sum(e => e.Start.Cross(e.End)) / 2;
    public double Area => Math.Abs(SignedArea);
    public double Perimeter => Edges.Sum(e => e.Length);
    public BoundingBox2D Bounds => BoundingBox2D.FromPoints(_vertices);

    public Vector2D Centroid
    {
        get
        {
            double area = SignedArea;
            if (Math.Abs(area) < 1e-12)
                throw new InvalidOperationException("A zero-area polygon has no centroid.");

            var sum = Vector2D.Zero;
            foreach (var e in Edges)
                sum += (e.Start + e.End) * e.Start.Cross(e.End);

            return sum * (1 / (6 * area));
        }
    }

    /// <summary>True when the point is inside or on the edge.</summary>
    public bool Contains(Vector2D p)
    {
        bool inside = false;

        foreach (var e in Edges)
        {
            if (e.DistanceTo(p) <= 1e-9)
                return true;

            var a = e.Start;
            var b = e.End;
            if ((a.Y > p.Y) != (b.Y > p.Y) &&
                p.X < (b.X - a.X) * (p.Y - a.Y) / (b.Y - a.Y) + a.X)
            {
                inside = !inside;
            }
        }

        return inside;
    }
}