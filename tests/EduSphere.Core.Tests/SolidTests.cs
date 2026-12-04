using EduSphere.Core.Geometry3D;
using Xunit;

namespace EduSphere.Core.Tests;

public class SolidTests
{
    private static Solid Make(string kind) => kind switch
    {
        "box" => new BoxSolid(2, 3, 4),
        "cylinder" => new CylinderSolid(3, 5),
        "cone" => new ConeSolid(3, 4),
        _ => new SphereSolid(3)
    };

    private static void AssertFormulas(Solid solid, double volume, double area)
    {
        Assert.Equal(volume, solid.Volume, 9);
        Assert.Equal(area, solid.SurfaceArea, 9);
    }

    [Fact]
    public void CrossOfXAndYIsZ() =>
        Assert.Equal(new Vector3D(0, 0, 1),
            new Vector3D(1, 0, 0).Cross(new Vector3D(0, 1, 0)));

    [Fact]
    public void BoxFormulas() => AssertFormulas(Make("box"), 24, 52);

    [Fact]
    public void CylinderFormulas() =>
        AssertFormulas(Make("cylinder"), 45 * Math.PI, 48 * Math.PI);

    [Fact]
    public void ConeFormulas() =>
        AssertFormulas(Make("cone"), 12 * Math.PI, 24 * Math.PI);

    [Fact]
    public void SphereFormulas() =>
        AssertFormulas(Make("sphere"), 36 * Math.PI, 36 * Math.PI);

    [Fact]
    public void BoxMeshMatchesFormulas()
    {
        var mesh = Make("box").ToMesh();

        Assert.Equal(24, mesh.Volume, 9);
        Assert.Equal(52, mesh.SurfaceArea, 9);
    }

    [Theory]
    [InlineData("cylinder")]
    [InlineData("cone")]
    [InlineData("sphere")]
    public void CurvedMeshIsWithinOnePercent(string kind)
    {
        var solid = Make(kind);
        var mesh = solid.ToMesh();

        Assert.InRange(mesh.Volume / solid.Volume, 0.99, 1.01);
        Assert.InRange(mesh.SurfaceArea / solid.SurfaceArea, 0.99, 1.01);
    }

    [Theory]
    [InlineData("box")]
    [InlineData("cylinder")]
    [InlineData("cone")]
    [InlineData("sphere")]
    public void MeshIsClosed(string kind) =>
        Assert.True(Make(kind).ToMesh().IsClosed());

    [Fact]
    public void InvalidSizeThrows() =>
        Assert.Throws<ArgumentOutOfRangeException>(
            () => { _ = new SphereSolid(0); });

    [Fact]
    public void TooFewSegmentsThrows() =>
        Assert.Throws<ArgumentOutOfRangeException>(
            () => { new SphereSolid(1).ToMesh(3); });
}