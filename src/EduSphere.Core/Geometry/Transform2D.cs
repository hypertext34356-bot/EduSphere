namespace EduSphere.Core.Geometry;

/// <summary>
/// 2D affine transform:
/// x' = M11*x + M12*y + OffsetX
/// y' = M21*x + M22*y + OffsetY
/// Use Identity as the starting value; default(Transform2D) is all zeros.
/// </summary>
public readonly record struct Transform2D(
    double M11, double M12,
    double M21, double M22,
    double OffsetX, double OffsetY)
{
    public static Transform2D Identity => new(1, 0, 0, 1, 0, 0);

    public static Transform2D Translation(Vector2D delta) =>
        new(1, 0, 0, 1, delta.X, delta.Y);

    public static Transform2D Scaling(double sx, double sy) =>
        new(sx, 0, 0, sy, 0, 0);

    /// <summary>Rotation about the origin. Positive angles turn +X towards +Y.</summary>
    public static Transform2D Rotation(double radians)
    {
        double cos = Math.Cos(radians);
        double sin = Math.Sin(radians);
        return new(cos, -sin, sin, cos, 0, 0);
    }

    public static Transform2D RotationAround(double radians, Vector2D pivot) =>
        Translation(pivot * -1)
            .Then(Rotation(radians))
            .Then(Translation(pivot));

    /// <summary>Applies this transform first, then the next one.</summary>
    public Transform2D Then(Transform2D next) => new(
        next.M11 * M11 + next.M12 * M21,
        next.M11 * M12 + next.M12 * M22,
        next.M21 * M11 + next.M22 * M21,
        next.M21 * M12 + next.M22 * M22,
        next.M11 * OffsetX + next.M12 * OffsetY + next.OffsetX,
        next.M21 * OffsetX + next.M22 * OffsetY + next.OffsetY);

    public Vector2D Apply(Vector2D p) => new(
        M11 * p.X + M12 * p.Y + OffsetX,
        M21 * p.X + M22 * p.Y + OffsetY);

    /// <summary>Returns the box enclosing the transformed corners.</summary>
    public BoundingBox2D Apply(BoundingBox2D box) => BoundingBox2D.FromPoints(
    [
        Apply(box.Min),
        Apply(new Vector2D(box.Max.X, box.Min.Y)),
        Apply(box.Max),
        Apply(new Vector2D(box.Min.X, box.Max.Y))
    ]);

    public Transform2D Inverse()
    {
        double det = M11 * M22 - M12 * M21;
        if (Math.Abs(det) < 1e-12)
            throw new InvalidOperationException("This transform cannot be inverted.");

        double a = M22 / det;
        double b = -M12 / det;
        double c = -M21 / det;
        double d = M11 / det;

        return new(a, b, c, d,
            -(a * OffsetX + b * OffsetY),
            -(c * OffsetX + d * OffsetY));
    }
}