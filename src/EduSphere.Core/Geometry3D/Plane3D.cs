namespace EduSphere.Core.Geometry3D;

public readonly record struct Plane3D
{
    public Plane3D(Vector3D point, Vector3D normal)
    {
        Point = point;
        Normal = normal.Normalized();
    }

    public Vector3D Point { get; }
    public Vector3D Normal { get; }

    /// <summary>Positive on the side the normal points to.</summary>
    public double SignedDistance(Vector3D p) => (p - Point).Dot(Normal);
}