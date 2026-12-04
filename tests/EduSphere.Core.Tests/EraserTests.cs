using System.Text.Json;
using EduSphere.Core.Bridge;
using EduSphere.Core.Commands;
using EduSphere.Core.Documents;
using EduSphere.Core.Geometry;
using EduSphere.Core.Ink;
using Xunit;

namespace EduSphere.Core.Tests;

public class EraserTests
{
    private static StrokeObject Stroke() => new([new(0, 0), new(100, 0)]);

    private static CircleObject Circle() => new(new Circle2D(Vector2D.Zero, 50));

    [Fact]
    public void FastDragSplitsStroke()
    {
        var result = AreaEraser.Erase([Stroke()], [new(50, -20), new(50, 20)], 5);

        Assert.Equal(2, result?.Count);
    }

    [Fact]
    public void MissReturnsNull() =>
        Assert.Null(AreaEraser.Erase([Stroke()], [new(50, 50)], 5));

    [Fact]
    public void TouchingOutlineRemovesShape()
    {
        var result = AreaEraser.Erase([Circle()], [new(50, 0)], 5);

        Assert.NotNull(result);
        Assert.Empty(result);
    }

    [Fact]
    public void ErasingInsideShapeKeepsIt() =>
        Assert.Null(AreaEraser.Erase([Circle()], [Vector2D.Zero], 5));

    [Fact]
    public void ReplaceCanBeUndone()
    {
        var layer = new Layer("L");
        var first = Stroke();
        var second = Circle();
        layer.Add(first);
        layer.Add(second);
        var command = new ReplaceObjectsCommand(layer, "Swap", [second]);

        command.Execute();
        Assert.Single(layer.Objects);

        command.Undo();
        Assert.Equal([first.Id, second.Id], layer.Objects.Select(o => o.Id));
    }

    private sealed class Board
    {
        private readonly BoardSession _session = new("unused.edus");
        private readonly Guid _pageId;
        private readonly Guid _layerId;

        public Board()
        {
            var page = Send("getState").GetProperty("result")
                .GetProperty("lesson").GetProperty("pages")[0];

            _pageId = page.GetProperty("id").GetGuid();
            _layerId = page.GetProperty("layers")[0].GetProperty("id").GetGuid();
        }

        public JsonElement Send(string type, object? payload = null)
        {
            string reply = _session.Handle(
                JsonSerializer.Serialize(new { id = 1, type, payload }));

            using var document = JsonDocument.Parse(reply);
            return document.RootElement.Clone();
        }

        public Guid Add(params double[] points)
        {
            var id = Guid.NewGuid();

            Send("addObject", new
            {
                pageId = _pageId,
                layerId = _layerId,
                @object = new
                {
                    type = "stroke",
                    id,
                    transform = new double[] { 1, 0, 0, 1, 0, 0 },
                    width = 3,
                    points
                }
            });

            return id;
        }

        public JsonElement Erase(double radius) => Send("erase", new
        {
            pageId = _pageId,
            layerId = _layerId,
            points = new double[] { 50, 0 },
            radius
        });

        public JsonElement Recognize(Guid objectId) => Send("recognizeShape",
            new { pageId = _pageId, layerId = _layerId, objectId });
    }

    private static JsonElement Objects(JsonElement reply) =>
        reply.GetProperty("result").GetProperty("lesson")
            .GetProperty("pages")[0].GetProperty("layers")[0].GetProperty("objects");

    private static string? FirstType(JsonElement reply) =>
        Objects(reply)[0].GetProperty("type").GetString();

    private static double[] RectanglePoints()
    {
        Vector2D[] corners = [new(0, 0), new(100, 0), new(100, 60), new(0, 60), new(0, 0)];

        return Enumerable.Range(0, 4)
            .SelectMany(i => Enumerable.Range(0, 21).Select(j =>
                corners[i] + (corners[i + 1] - corners[i]) * (j / 20.0)))
            .SelectMany(p => new[] { p.X, p.Y })
            .ToArray();
    }

    [Fact]
    public void EraseMessageIsOneUndoStep()
    {
        var board = new Board();
        board.Add(0, 0, 100, 0);

        Assert.Equal(2, Objects(board.Erase(5)).GetArrayLength());
        Assert.Equal(1, Objects(board.Send("undo")).GetArrayLength());
    }

    [Fact]
    public void RecognitionCanBeUndone()
    {
        var board = new Board();
        var id = board.Add(RectanglePoints());

        Assert.Equal("polygon", FirstType(board.Recognize(id)));
        Assert.Equal("stroke", FirstType(board.Send("undo")));
    }

    [Fact]
    public void UnrecognizedStrokeAddsNoHistory()
    {
        var board = new Board();
        var id = board.Add(0, 0, 50, 50, 100, 0);

        board.Recognize(id);

        Assert.Equal(0, Objects(board.Send("undo")).GetArrayLength());
    }

    [Fact]
    public void InvalidRadiusIsRejected() =>
        Assert.False(new Board().Erase(0).GetProperty("ok").GetBoolean());
}