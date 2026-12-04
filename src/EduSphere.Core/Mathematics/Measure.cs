using EduSphere.Core.Geometry;

namespace EduSphere.Core.Mathematics;

public static class Measure
{
    /// <summary>The angle a-vertex-b, from 0 to 180 degrees.</summary>
    public static double AngleDegrees(Vector2D a, Vector2D vertex, Vector2D b)
    {
        var u = a - vertex;
        var v = b - vertex;

        if (u.Length < 1e-12 || v.Length < 1e-12)
            throw new ArgumentException("An angle needs two non-zero sides.");

        return Math.Atan2(Math.Abs(u.Cross(v)), u.Dot(v)) * 180 / Math.PI;
    }
}