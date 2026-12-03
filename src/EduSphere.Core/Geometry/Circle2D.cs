namespace EduSphere.Core.Geometry;

public readonly record struct Circle2D
{
    public Vector2D Center { get; }
    public double Radius { get; }

    public Circle2D(Vector2D center, double radius)
    {
        if (!double.IsFinite(radius) || radius < 0)
            throw new ArgumentOutOfRangeException(nameof(radius));

        Center = center;
        Radius = radius;
    }

    public double Area => Math.PI * Radius * Radius;
    public double Circumference => 2 * Math.PI * Radius;

    public BoundingBox2D Bounds => BoundingBox2D.FromPoints(
    [
        Center - new Vector2D(Radius, Radius),
        Center + new Vector2D(Radius, Radius)
    ]);

    public bool Contains(Vector2D p) => Center.DistanceTo(p) <= Radius + 1e-9;

    /// <summary>Points where the segment meets the circle's edge.</summary>
    public IReadOnlyList<Vector2D> Intersect(LineSegment2D segment)
    {
        var hits = new List<Vector2D>();
        var d = segment.End - segment.Start;
        var f = segment.Start - Center;

        double a = d.Dot(d);
        if (a < 1e-24)
            return hits;

        double b = 2 * f.Dot(d);
        double c = f.Dot(f) - Radius * Radius;
        double discriminant = b * b - 4 * a * c;
        if (discriminant < -1e-9)
            return hits;

        double root = Math.Sqrt(Math.Max(0, discriminant));
        AddIfOnSegment((-b - root) / (2 * a));
        if (root > 1e-9)
            AddIfOnSegment((-b + root) / (2 * a));

        return hits;

        void AddIfOnSegment(double t)
        {
            if (t >= -1e-9 && t <= 1 + 1e-9)
                hits.Add(segment.Start + d * t);
        }
    }
}
