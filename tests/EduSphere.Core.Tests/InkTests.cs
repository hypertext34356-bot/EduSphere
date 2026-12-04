using EduSphere.Core.Commands;
using EduSphere.Core.Documents;
using EduSphere.Core.Geometry;
using EduSphere.Core.Ink;
using Xunit;

namespace EduSphere.Core.Tests;

public class InkTests
{
    private static StrokeObject Stroke() => new([new(0, 0), new(10, 0)]);

    [Fact]
    public void SimplifyReducesStraightLine()
    {
        var points = Enumerable.Range(0, 20).Select(i => new Vector2D(i, 0)).ToArray();

        Assert.Equal(2, StrokeProcessor.Simplify(points).Count);
    }

    [Fact]
    public void SimplifyKeepsCorner()
    {
        Vector2D[] points = [new(0, 0), new(5, 0), new(10, 0), new(10, 5), new(10, 10)];

        var result = StrokeProcessor.Simplify(points, 0.5);

        Assert.Equal(3, result.Count);
        Assert.Equal(new Vector2D(10, 0), result[1]);
    }

    [Fact]
    public void SmoothKeepsEndPoints()
    {
        Vector2D[] points = [new(0, 0), new(10, 0), new(10, 10)];

        var result = StrokeProcessor.Smooth(points);

        Assert.Equal(points[0], result[0]);
        Assert.Equal(points[^1], result[^1]);
    }

    [Fact]
    public void SmoothRoundsCorner()
    {
        Vector2D[] points = [new(0, 0), new(10, 0), new(10, 10)];

        var result = StrokeProcessor.Smooth(points, 1);

        Assert.Equal(6, result.Count);
        Assert.DoesNotContain(new Vector2D(10, 0), result);
    }

    [Fact]
    public void ErasingMiddleLeavesTwoPieces()
    {
        var pieces = StrokeEraser.Erase(Stroke(), new(5, 0), 1);

        Assert.NotNull(pieces);
        Assert.Equal(2, pieces.Count);
        Assert.Equal(3, pieces[0].Points[^1].X, 9);
        Assert.Equal(7, pieces[1].Points[0].X, 9);
    }

    [Fact]
    public void MissReturnsNull() =>
        Assert.Null(StrokeEraser.Erase(Stroke(), new(5, 20), 1));

    [Fact]
    public void LargeEraserRemovesWholeStroke()
    {
        var pieces = StrokeEraser.Erase(Stroke(), new(5, 0), 20);

        Assert.NotNull(pieces);
        Assert.Empty(pieces);
    }

    [Fact]
    public void DotCanBeErased()
    {
        var pieces = StrokeEraser.Erase(new StrokeObject([new(1, 1)]), new(1, 1), 3);

        Assert.NotNull(pieces);
        Assert.Empty(pieces);
    }

    [Fact]
    public void EraseCanBeUndone()
    {
        var layer = new Layer("L");
        var stroke = Stroke();
        layer.Add(stroke);
        var history = new CommandHistory();
        var pieces = StrokeEraser.Erase(stroke, new(5, 0), 1)!;

        history.Execute(new EraseStrokeCommand(layer, stroke, pieces));
        Assert.Equal(2, layer.Objects.Count);

        history.Undo();
        Assert.Same(stroke, Assert.Single(layer.Objects));
    }
}