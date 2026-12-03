using EduSphere.Core.Geometry;
using Xunit;

namespace EduSphere.Core.Tests;

public class ShapeTests
{
    private static Polygon2D Rectangle() =>
        new([new(0, 0), new(4, 0), new(4, 3), new(0, 3)]);

    [Fact]
    public void SegmentLengthAndMidpoint()
    {
        var s = new LineSegment2D(new(0, 0), new(6, 8));

        Assert.Equal(10, s.Length, 9);
        Assert.Equal(new Vector2D(3, 4), s.Midpoint);
    }

    [Fact]
    public void ClosestPointStopsAtSegmentEnd()
    {
        var s = new LineSegment2D(new(0, 0), new(10, 0));

        Assert.Equal(new Vector2D(10, 0), s.ClosestPoint(new(15, 4)));
    }

    [Fact]
    public void CrossingSegmentsIntersect()
    {
        var a = new LineSegment2D(new(0, 0), new(4, 4));
        var b = new LineSegment2D(new(0, 4), new(4, 0));

        Assert.True(a.TryIntersect(b, out var point));
        Assert.Equal(new Vector2D(2, 2), point);
    }

    [Fact]
    public void SeparateAndParallelSegmentsDoNotIntersect()
    {
        var shortLine = new LineSegment2D(new(0, 0), new(1, 1));
        var diagonal = new LineSegment2D(new(0, 4), new(4, 0));
        var bottom = new LineSegment2D(new(0, 0), new(4, 0));
        var top = new LineSegment2D(new(0, 1), new(4, 1));

        Assert.False(shortLine.TryIntersect(diagonal, out _));
        Assert.False(bottom.TryIntersect(top, out _));
    }

    [Fact]
    public void CircleAreaAndCircumference()
    {
        var c = new Circle2D(Vector2D.Zero, 2);

        Assert.Equal(4 * Math.PI, c.Area, 9);
        Assert.Equal(4 * Math.PI, c.Circumference, 9);
    }

    [Fact]
    public void LineThroughCircleHitsTwice()
    {
        var c = new Circle2D(Vector2D.Zero, 5);
        var hits = c.Intersect(new LineSegment2D(new(-10, 0), new(10, 0)));

        Assert.Equal(2, hits.Count);
        Assert.Equal(-5, hits[0].X, 9);
        Assert.Equal(5, hits[1].X, 9);
    }

    [Fact]
    public void TangentLineHitsOnce()
    {
        var c = new Circle2D(Vector2D.Zero, 5);

        Assert.Single(c.Intersect(new LineSegment2D(new(-10, 5), new(10, 5))));
    }

    [Fact]
    public void NegativeRadiusThrows() =>
        Assert.Throws<ArgumentOutOfRangeException>(
            () => { _ = new Circle2D(Vector2D.Zero, -1); });

    [Fact]
    public void RectangleAreaAndPerimeter()
    {
        Assert.Equal(12, Rectangle().Area, 9);
        Assert.Equal(14, Rectangle().Perimeter, 9);
    }

    [Fact]
    public void AreaIsPositiveInEitherDirection()
    {
        var reversed = new Polygon2D(Rectangle().Vertices.Reverse());

        Assert.Equal(12, reversed.Area, 9);
    }

    [Fact]
    public void ConcavePolygonContainment()
    {
        var shape = new Polygon2D(
            [new(0, 0), new(4, 0), new(4, 2), new(2, 2), new(2, 4), new(0, 4)]);

        Assert.True(shape.Contains(new(1, 3)));
        Assert.True(shape.Contains(new(4, 1)));
        Assert.False(shape.Contains(new(3, 3)));
    }

    [Fact]
    public void RectangleCentroid()
    {
        var center = Rectangle().Centroid;

        Assert.Equal(2, center.X, 9);
        Assert.Equal(1.5, center.Y, 9);
    }

    [Fact]
    public void TwoVerticesAreNotAPolygon() =>
        Assert.Throws<ArgumentException>(
            () => { _ = new Polygon2D([new(0, 0), new(1, 1)]); });
}