using EduSphere.Core.Geometry3D;
using Xunit;

namespace EduSphere.Core.Tests;

public class SliceTests
{
    private static readonly Vector3D Up = new(0, 1, 0);

    private static Mesh Box() => new BoxSolid(2, 3, 4).ToMesh();

    private static Mesh Make(string kind) => kind switch
    {
        "box" => Box(),
        "cylinder" => new CylinderSolid(3, 5).ToMesh(),
        "cone" => new ConeSolid(3, 4).ToMesh(),
        _ => new SphereSolid(3).ToMesh()
    };

    private static SliceResult Cut(Mesh mesh, Vector3D point, Vector3D normal)
    {
        var result = MeshSlicer.Cut(mesh, new Plane3D(point, normal));
        Assert.NotNull(result);
        return result;
    }

    [Fact]
    public void ZeroNormalThrows() =>
        Assert.Throws<InvalidOperationException>(
            () => { _ = new Plane3D(Vector3D.Zero, Vector3D.Zero); });

    [Fact]
    public void HorizontalBoxCut()
    {
        var result = Cut(Box(), Vector3D.Zero, Up);

        Assert.Equal(8, result.SectionArea, 9);
        Assert.Equal(12, result.SectionPerimeter, 9);
        Assert.Equal(12, result.Below.Volume, 9);
        Assert.Equal(12, result.Above.Volume, 9);
    }

    [Fact]
    public void OffCenterBoxCut()
    {
        var result = Cut(Box(), new(0, 0.5, 0), Up);

        Assert.Equal(16, result.Below.Volume, 9);
        Assert.Equal(8, result.Above.Volume, 9);
    }

    [Theory]
    [InlineData("box")]
    [InlineData("cylinder")]
    [InlineData("cone")]
    [InlineData("sphere")]
    public void TiltedCutGivesClosedHalves(string kind)
    {
        var result = Cut(Make(kind), Vector3D.Zero, new(1, 2, 3));

        Assert.True(result.Below.IsClosed());
        Assert.True(result.Above.IsClosed());
    }

    [Theory]
    [InlineData("box")]
    [InlineData("cylinder")]
    [InlineData("cone")]
    [InlineData("sphere")]
    public void HalvesAddUpToWhole(string kind)
    {
        var mesh = Make(kind);
        var result = Cut(mesh, new(0.2, 0.3, 0.1), new(1, 2, 3));

        Assert.Equal(mesh.Volume, result.Below.Volume + result.Above.Volume, 9);
    }

    [Fact]
    public void SphereSectionIsACircle()
    {
        var result = Cut(Make("sphere"), Vector3D.Zero, Up);

        Assert.InRange(result.SectionArea / (9 * Math.PI), 0.99, 1.01);
    }

    [Fact]
    public void ConeSectionHalfwayHasHalfRadius()
    {
        var result = Cut(Make("cone"), Vector3D.Zero, Up);

        Assert.InRange(result.SectionArea / (2.25 * Math.PI), 0.99, 1.01);
    }

    [Fact]
    public void DiagonalCutThroughEdges()
    {
        var result = Cut(Box(), Vector3D.Zero, new(2, 0, -1));

        Assert.Equal(3 * Math.Sqrt(20), result.SectionArea, 9);
        Assert.Equal(12, result.Below.Volume, 9);
        Assert.True(result.Below.IsClosed());
    }

    [Fact]
    public void MissingPlaneReturnsNull() =>
        Assert.Null(MeshSlicer.Cut(Box(), new Plane3D(new(0, 10, 0), Up)));

    [Fact]
    public void TouchingFaceReturnsNull() =>
        Assert.Null(MeshSlicer.Cut(Box(), new Plane3D(new(0, 1.5, 0), Up)));

    [Fact]
    public void ExplodeSeparatesHalves()
    {
        var (below, above) = Cut(Box(), Vector3D.Zero, Up).Explode(2);

        Assert.Equal(-1, below.Vertices.Max(v => v.Y), 9);
        Assert.Equal(1, above.Vertices.Min(v => v.Y), 9);
        Assert.Equal(12, above.Volume, 9);
    }
}