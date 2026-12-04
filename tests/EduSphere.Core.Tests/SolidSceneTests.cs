using EduSphere.Core.Geometry3D;
using Xunit;

namespace EduSphere.Core.Tests;

public class SolidSceneTests
{
    private static SolidView Box(bool cut = true, double position = 0.5, double gap = 0) =>
        SolidScene.Build("box", 2, 3, 4, cut, position, 0, gap);

    private static IEnumerable<double> Heights(MeshData mesh) =>
        mesh.Vertices.Where((_, i) => i % 3 == 1);

    [Fact]
    public void UncutBoxIsOneMesh()
    {
        var view = Box(cut: false);

        Assert.Single(view.Meshes);
        Assert.Equal(24, view.Volume, 9);
        Assert.Null(view.SectionArea);
    }

    [Fact]
    public void CutGivesTwoHalves()
    {
        var view = Box();

        Assert.Equal(2, view.Meshes.Length);
        Assert.Equal(8, view.SectionArea!.Value, 9);
    }

    [Fact]
    public void BothHalvesHaveCapFaces() =>
        Assert.All(Box().Meshes, m => Assert.Contains(true, m.Cap));

    [Fact]
    public void GapSeparatesHalves()
    {
        var view = Box(gap: 2);

        Assert.Equal(-1, Heights(view.Meshes[0]).Max(), 9);
        Assert.Equal(1, Heights(view.Meshes[1]).Min(), 9);
    }

    [Fact]
    public void CutAtEdgeLeavesSolidWhole() =>
        Assert.Single(Box(position: 0).Meshes);

    [Fact]
    public void UnknownKindThrows() =>
        Assert.Throws<ArgumentException>(
            () => { SolidScene.Build("torus", 1, 1, 1, false, 0.5, 0, 0); });

    [Fact]
    public void InvalidSizeThrows() =>
        Assert.Throws<ArgumentOutOfRangeException>(
            () => { SolidScene.Build("sphere", 0, 1, 1, false, 0.5, 0, 0); });
}