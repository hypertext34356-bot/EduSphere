namespace EduSphere.Core.Geometry;

/// <summary>A straight line between two points.</summary>
public readonly record struct LineSegment2D(Vector2D Start, Vector2D End)
{
    public double Length => Start.DistanceTo(End);
    public Vector2D Midpoint => (Start + End) * 0.5;

    public Vector2D ClosestPoint(Vector2D p)
    {
        var d = End - Start;
        double lengthSquared = d.Dot(d);
        if (lengthSquared < 1e-24)
            return Start;

        double t = Math.Clamp((p - Start).Dot(d) / lengthSquared, 0, 1);
        return Start + d * t;
    }

    public double DistanceTo(Vector2D p) => p.DistanceTo(ClosestPoint(p));

    /// <summary>
    /// Finds a single crossing point. Returns false for parallel
    /// or overlapping segments.
    /// </summary>
    public bool TryIntersect(LineSegment2D other, out Vector2D point)
    {
        point = Vector2D.Zero;

        var r = End - Start;
        var s = other.End - other.Start;
        double denominator = r.Cross(s);
        if (Math.Abs(denominator) < 1e-12)
            return false;

        var gap = other.Start - Start;
        double t = gap.Cross(s) / denominator;
        double u = gap.Cross(r) / denominator;

        const double eps = 1e-9;
        if (t < -eps || t > 1 + eps || u < -eps || u > 1 + eps)
            return false;

        point = Start + r * t;
        return true;
    }
}