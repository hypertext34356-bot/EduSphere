using EduSphere.Core.Documents;
using EduSphere.Core.Geometry;
using EduSphere.Core.Recognition;
using Xunit;

namespace EduSphere.Core.Tests;

public class RoughShapeTests
{
    private static ShapeKind? Kind(IEnumerable<Vector2D> points) =>
        ShapeRecognizer.Recognize(new StrokeObject(points))?.Kind;

    private static IEnumerable<Vector2D> Curve(
        double a, double b, double degrees = 360, double wobble = 0) =>
        Enumerable.Range(0, 73).Select(i =>
        {
            double t = degrees * Math.PI / 180 * i / 72;
            double r = 1 + wobble * Math.Sin(5 * t);
            return new Vector2D(a * r * Math.Cos(t), b * r * Math.Sin(t));
        });

    private static Vector2D[] Trace(params Vector2D[] corners) =>
        Enumerable.Range(0, corners.Length - 1)
            .SelectMany(i => Enumerable.Range(0, 20).Select(j =>
                corners[i] + (corners[i + 1] - corners[i]) * (j / 20.0)))
            .Append(corners[^1])
            .ToArray();

    [Fact]
    public void OvalBecomesEllipse() =>
        Assert.Equal(ShapeKind.Ellipse, Kind(Curve(100, 55, wobble: 0.02)));

    [Fact]
    public void LumpyCircleIsStillACircle() =>
        Assert.Equal(ShapeKind.Circle, Kind(Curve(50, 50, wobble: 0.05)));

    [Fact]
    public void CircleWithSmallGapIsClosed() =>
        Assert.Equal(ShapeKind.Circle, Kind(Curve(50, 50, degrees: 330)));

    [Fact]
    public void SmallSquareIsRecognized() =>
        Assert.Equal(ShapeKind.Rectangle, Kind(Trace(
            new(0, 0), new(20, 0), new(20, 20), new(0, 20), new(0, 0))));

    [Fact]
    public void OvershootingRectangleIsRecognized() =>
        Assert.Equal(ShapeKind.Rectangle, Kind(Trace(
            new(-10, 0), new(100, 0), new(100, 60), new(0, 60), new(0, -10))));

    [Fact]
    public void NearlyLevelLineIsStraightened()
    {
        var result = ShapeRecognizer.Recognize(
            new StrokeObject(Trace(new(0, 0), new(100, 4), new(200, 6))));

        var line = Assert.IsType<LineObject>(result?.Shape);
        Assert.Equal(line.Line.Start.Y, line.Line.End.Y, 9);
    }
}