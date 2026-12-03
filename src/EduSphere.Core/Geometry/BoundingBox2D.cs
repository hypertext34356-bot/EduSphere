namespace EduSphere.Core.Geometry;

/// <summary>An axis-aligned rectangle that encloses points or objects.</summary>
public readonly record struct BoundingBox2D
{
    public Vector2D Min { get; }
    public Vector2D Max { get; }

    private BoundingBox2D(Vector2D min, Vector2D max)
    {
        Min = min;
        Max = max;
    }

    public double Width => Max.X - Min.X;
    public double Height => Max.Y - Min.Y;
    public Vector2D Center => (Min + Max) * 0.5;

    public static BoundingBox2D FromPoints(IEnumerable<Vector2D> points)
    {
        ArgumentNullException.ThrowIfNull(points);

        double minX = double.PositiveInfinity, minY = double.PositiveInfinity;
        double maxX = double.NegativeInfinity, maxY = double.NegativeInfinity;
        bool any = false;

        foreach (var p in points)
        {
            any = true;
            minX = Math.Min(minX, p.X);
            minY = Math.Min(minY, p.Y);
            maxX = Math.Max(maxX, p.X);
            maxY = Math.Max(maxY, p.Y);
        }

        if (!any)
            throw new ArgumentException("At least one point is required.", nameof(points));

        return new BoundingBox2D(new Vector2D(minX, minY), new Vector2D(maxX, maxY));
    }

    public bool Contains(Vector2D p) =>
        p.X >= Min.X && p.X <= Max.X && p.Y >= Min.Y && p.Y <= Max.Y;

    public bool Intersects(BoundingBox2D other) =>
        Min.X <= other.Max.X && Max.X >= other.Min.X &&
        Min.Y <= other.Max.Y && Max.Y >= other.Min.Y;

    public BoundingBox2D Union(BoundingBox2D other) =>
        FromPoints([Min, Max, other.Min, other.Max]);
}