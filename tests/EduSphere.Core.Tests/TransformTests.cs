using EduSphere.Core.Geometry;
using Xunit;

namespace EduSphere.Core.Tests;

public class TransformTests
{
    private static void AssertClose(double x, double y, Vector2D actual)
    {
        Assert.Equal(x, actual.X, 9);
        Assert.Equal(y, actual.Y, 9);
    }

    [Fact]
    public void TranslationMovesPoint() =>
        AssertClose(4, 6, Transform2D.Translation(new(3, 4)).Apply(new Vector2D(1, 2)));

    [Fact]
    public void ScalingResizesPoint() =>
        AssertClose(6, 8, Transform2D.Scaling(3, 2).Apply(new Vector2D(2, 4)));

    [Fact]
    public void RotationByNinetyDegrees() =>
        AssertClose(0, 1, Transform2D.Rotation(Math.PI / 2).Apply(new Vector2D(1, 0)));

    [Fact]
    public void RotationAroundPivot()
    {
        var t = Transform2D.RotationAround(Math.PI / 2, new(1, 1));
        AssertClose(1, 2, t.Apply(new Vector2D(2, 1)));
    }

    [Fact]
    public void OrderOfOperationsMatters()
    {
        var move = Transform2D.Translation(new(1, 0));
        var scale = Transform2D.Scaling(2, 2);

        AssertClose(2, 0, move.Then(scale).Apply(Vector2D.Zero));
        AssertClose(1, 0, scale.Then(move).Apply(Vector2D.Zero));
    }

    [Fact]
    public void InverseRestoresOriginalPoint()
    {
        var t = Transform2D.Scaling(2, 3)
            .Then(Transform2D.Rotation(0.7))
            .Then(Transform2D.Translation(new(5, -4)));

        var original = new Vector2D(8, 9);

        AssertClose(8, 9, t.Inverse().Apply(t.Apply(original)));
    }

    [Fact]
    public void ZeroScaleCannotBeInverted() =>
        Assert.Throws<InvalidOperationException>(
            () => { Transform2D.Scaling(0, 1).Inverse(); });

    [Fact]
    public void RotatedBoxIsStillEnclosed()
    {
        var box = BoundingBox2D.FromPoints([new(0, 0), new(4, 2)]);
        var result = Transform2D.Rotation(Math.PI / 2).Apply(box);

        AssertClose(-2, 0, result.Min);
        AssertClose(0, 4, result.Max);
    }
}