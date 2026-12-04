using EduSphere.Core.Documents;
using EduSphere.Core.Geometry;
using EduSphere.Core.Recognition;
using Xunit;

namespace EduSphere.Core.Tests;

public class RecognitionTests
{
    private static Vector2D[] Trace(params Vector2D[] corners)
    {
        var points = new List<Vector2D>();

        for (int i = 0; i < corners.Length - 1; i++)
            for (int j = 0; j < 20; j++)
                points.Add(corners[i] + (corners[i + 1] - corners[i]) * (j / 20.0));

        points.Add(corners[^1]);
        return points.ToArray();
    }

    private static Vector2D[] Box() =>
        Trace(new(0, 0), new(100, 0), new(100, 60), new(0, 60), new(0, 0));

    private static RecognizedShape? Recognize(IEnumerable<Vector2D> points) =>
        ShapeRecognizer.Recognize(new StrokeObject(points));

    private static void AssertRectangle(RecognizedShape? result)
    {
        Assert.NotNull(result);
        Assert.Equal(ShapeKind.Rectangle, result.Kind);
        var polygon = Assert.IsType<PolygonObject>(result.Shape);
        Assert.InRange(polygon.Polygon.Area, 5700, 6300);
    }

    [Fact]
    public void WobblyLineIsRecognized()
    {
        var points = Enumerable.Range(0, 21)
            .Select(i => new Vector2D(i * 5, i % 2));

        Assert.Equal(ShapeKind.Line, Recognize(points)?.Kind);
    }

    [Fact]
    public void RoughCircleIsRecognized()
    {
        var points = Enumerable.Range(0, 41).Select(i =>
        {
            double a = 2 * Math.PI * i / 40;
            double r = i % 2 == 0 ? 51 : 49;
            return new Vector2D(r * Math.Cos(a), r * Math.Sin(a));
        });

        var result = Recognize(points);

        Assert.NotNull(result);
        Assert.Equal(ShapeKind.Circle, result.Kind);
        var circle = Assert.IsType<CircleObject>(result.Shape);
        Assert.InRange(circle.Circle.Radius, 47, 53);
    }

    [Fact]
    public void RectangleIsRecognized() => AssertRectangle(Recognize(Box()));

    [Fact]
    public void RectangleStartedMidEdgeIsRecognized() =>
        AssertRectangle(Recognize(Trace(
            new(50, 0), new(100, 0), new(100, 60),
            new(0, 60), new(0, 0), new(50, 0))));

    [Fact]
    public void RotatedRectangleIsRecognized() =>
        AssertRectangle(Recognize(Box().Select(Transform2D.Rotation(0.5).Apply)));

    [Fact]
    public void TriangleIsRecognized()
    {
        var result = Recognize(Trace(new(0, 0), new(100, 0), new(50, 80), new(0, 0)));

        Assert.Equal(ShapeKind.Triangle, result?.Kind);
    }

    [Fact]
    public void OpenCornerIsNotAShape() =>
        Assert.Null(Recognize(Trace(new(0, 0), new(50, 50), new(100, 0))));

    [Fact]
    public void TinyMarkIsIgnored() =>
        Assert.Null(Recognize([new(0, 0), new(2, 2)]));
}