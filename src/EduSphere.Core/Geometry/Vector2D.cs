namespace EduSphere.Core.Geometry;

/// <summary>A 2D point or direction.</summary>
public readonly record struct Vector2D(double X, double Y)
{
    public static Vector2D Zero => new(0, 0);

    public double Length => Math.Sqrt(X * X + Y * Y);

    public static Vector2D operator +(Vector2D a, Vector2D b) => new(a.X + b.X, a.Y + b.Y);
    public static Vector2D operator -(Vector2D a, Vector2D b) => new(a.X - b.X, a.Y - b.Y);
    public static Vector2D operator *(Vector2D v, double s) => new(v.X * s, v.Y * s);
    public static Vector2D operator *(double s, Vector2D v) => v * s;

    public double Dot(Vector2D other) => X * other.X + Y * other.Y;

    /// <summary>Z component of the 3D cross product.</summary>
    public double Cross(Vector2D other) => X * other.Y - Y * other.X;

    public double DistanceTo(Vector2D other) => (this - other).Length;

    public Vector2D Normalized()
    {
        double length = Length;
        if (length < 1e-12)
            throw new InvalidOperationException("Cannot normalize a zero-length vector.");

        return new Vector2D(X / length, Y / length);
    }
}