using EduSphere.Core.Geometry;
using EduSphere.Core.Simulation;
using Xunit;

namespace EduSphere.Core.Tests;

public class OpticsTests
{
    private static readonly Vector2D Up = new(0, 1);

    private static Vector2D Incoming(double degrees)
    {
        double a = degrees * Math.PI / 180;
        return new Vector2D(Math.Sin(a), -Math.Cos(a));
    }

    private static void AssertImage(double f, double u, double v, double m)
    {
        var image = Optics.FormImage(f, u);

        Assert.NotNull(image);
        Assert.Equal(v, image.Distance, 9);
        Assert.Equal(m, image.Magnification, 9);
    }

    [Fact]
    public void ReflectionFlipsNormalComponent() =>
        Assert.Equal(new Vector2D(1, 1), Optics.Reflect(new(1, -1), Up));

    [Fact]
    public void ReflectionIgnoresNormalSide() =>
        Assert.Equal(new Vector2D(1, 1), Optics.Reflect(new(1, -1), new(0, -1)));

    [Fact]
    public void RefractionFollowsSnellsLaw()
    {
        var result = Optics.Refract(Incoming(30), Up, 1, 1.5);

        Assert.NotNull(result);
        Assert.Equal(1.0 / 3, result.Value.X, 9);
        Assert.True(result.Value.Y < 0);
    }

    [Fact]
    public void StraightRayDoesNotBend()
    {
        var result = Optics.Refract(Incoming(0), Up, 1, 1.5);

        Assert.NotNull(result);
        Assert.Equal(0, result.Value.X, 9);
        Assert.Equal(-1, result.Value.Y, 9);
    }

    [Fact]
    public void SteepRayIsTotallyReflected() =>
        Assert.Null(Optics.Refract(Incoming(60), Up, 1.5, 1));

    [Fact]
    public void GlassToAirCriticalAngle() =>
        Assert.Equal(41.8103149, Optics.CriticalAngle(1.5, 1)!.Value, 6);

    [Fact]
    public void NoCriticalAngleIntoDenserMedium() =>
        Assert.Null(Optics.CriticalAngle(1, 1.5));

    [Fact]
    public void ConvexLensGivesRealInvertedImage() =>
        AssertImage(10, 30, 15, -0.5);

    [Fact]
    public void MagnifyingGlassGivesVirtualUprightImage() =>
        AssertImage(10, 5, -10, 2);

    [Fact]
    public void ConcaveLensGivesSmallerVirtualImage() =>
        AssertImage(-10, 10, -5, 0.5);

    [Fact]
    public void ObjectAtFocusHasNoImage() =>
        Assert.Null(Optics.FormImage(10, 10));

    [Fact]
    public void ZeroFocalLengthIsRejected() =>
        Assert.Throws<ArgumentOutOfRangeException>(
            () => { Optics.FormImage(0, 10); });
}