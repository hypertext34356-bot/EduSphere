using EduSphere.Core.Geometry;
using Xunit;

namespace EduSphere.Core.Tests;

public class GeometryTests
{
    [Fact]
    public void AddAndSubtract()
    {
        var a = new Vector2D(1, 2);
        var b = new Vector2D(3, 5);

        Assert.Equal(new Vector2D(4, 7), a + b);
        Assert.Equal(new Vector2D(2, 3), b - a);
    }

    [Fact]
    public void LengthOfThreeFourIsFive() =>
        Assert.Equal(5, new Vector2D(3, 4).Length, 9);

    [Fact]
    public void NormalizedHasLengthOne() =>
        Assert.Equal(1, new Vector2D(10, -7).Normalized().Length, 9);

    [Fact]
    public void NormalizingZeroThrows() =>
        Assert.Throws<InvalidOperationException>(() => { Vector2D.Zero.Normalized(); });

    [Fact]
    public void DotAndCrossOfPerpendicularVectors()
    {
        var x = new Vector2D(1, 0);
        var y = new Vector2D(0, 1);

        Assert.Equal(0, x.Dot(y), 9);
        Assert.Equal(1, x.Cross(y), 9);
    }

    [Fact]
    public void BoxFromPoints()
    {
        var box = BoundingBox2D.FromPoints([new(2, 8), new(-1, 3), new(5, 4)]);

        Assert.Equal(new Vector2D(-1, 3), box.Min);
        Assert.Equal(new Vector2D(5, 8), box.Max);
        Assert.Equal(6, box.Width, 9);
        Assert.Equal(5, box.Height, 9);
    }

    [Fact]
    public void ContainsIncludesEdges()
    {
        var box = BoundingBox2D.FromPoints([new(0, 0), new(10, 10)]);

        Assert.True(box.Contains(new Vector2D(10, 5)));
        Assert.False(box.Contains(new Vector2D(10.1, 5)));
    }

    [Fact]
    public void IntersectionIsDetected()
    {
        var a = BoundingBox2D.FromPoints([new(0, 0), new(5, 5)]);
        var b = BoundingBox2D.FromPoints([new(4, 4), new(8, 8)]);
        var c = BoundingBox2D.FromPoints([new(6, 6), new(9, 9)]);

        Assert.True(a.Intersects(b));
        Assert.False(a.Intersects(c));
    }

    [Fact]
    public void UnionCoversBothBoxes()
    {
        var a = BoundingBox2D.FromPoints([new(0, 0), new(1, 1)]);
        var b = BoundingBox2D.FromPoints([new(4, -2), new(6, 3)]);

        var union = a.Union(b);

        Assert.Equal(new Vector2D(0, -2), union.Min);
        Assert.Equal(new Vector2D(6, 3), union.Max);
    }

    [Fact]
    public void EmptyPointListThrows() =>
        Assert.Throws<ArgumentException>(() => { BoundingBox2D.FromPoints([]); });
}