using EduSphere.Core.Geometry;

namespace EduSphere.Core.Simulation;

/// <summary>Distance is positive for real images, negative for virtual ones.</summary>
public sealed record ImageResult(double Distance, double Magnification)
{
    public bool IsReal => Distance > 0;
    public bool IsUpright => Magnification > 0;
}

public static class Optics
{
    public static Vector2D Reflect(Vector2D direction, Vector2D normal)
    {
        var n = normal.Normalized();
        return direction - n * (2 * direction.Dot(n));
    }

    /// <summary>
    /// Snell's law for a ray passing from index n1 into n2.
    /// Returns a unit direction, or null for total internal reflection.
    /// </summary>
    public static Vector2D? Refract(
        Vector2D direction, Vector2D normal, double n1, double n2)
    {
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(n1);
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(n2);

        var d = direction.Normalized();
        var n = normal.Normalized();
        double cos = -d.Dot(n);

        // Make the normal face the incoming ray.
        if (cos < 0)
        {
            n = n * -1;
            cos = -cos;
        }

        double ratio = n1 / n2;
        double k = 1 - ratio * ratio * (1 - cos * cos);

        if (k < 0)
            return null;

        return d * ratio + n * (ratio * cos - Math.Sqrt(k));
    }

    /// <summary>In degrees, or null when total internal reflection cannot occur.</summary>
    public static double? CriticalAngle(double n1, double n2)
    {
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(n1);
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(n2);

        return n1 > n2 ? Math.Asin(n2 / n1) * 180 / Math.PI : null;
    }

    /// <summary>
    /// Uses 1/f = 1/v + 1/u (real is positive), for thin lenses and
    /// spherical mirrors. f is positive for a convex lens or concave mirror.
    /// Returns null when the image is at infinity.
    /// </summary>
    public static ImageResult? FormImage(double focalLength, double objectDistance)
    {
        if (!double.IsFinite(focalLength) || focalLength == 0)
            throw new ArgumentOutOfRangeException(nameof(focalLength));
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(objectDistance);

        if (Math.Abs(objectDistance - focalLength) < 1e-9)
            return null;

        double distance = focalLength * objectDistance / (objectDistance - focalLength);

        return new ImageResult(distance, -distance / objectDistance);
    }
}