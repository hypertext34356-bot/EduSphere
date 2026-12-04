using System.Text.Json;
using EduSphere.Core.Bridge;
using EduSphere.Core.Documents;
using EduSphere.Core.Geometry;
using EduSphere.Core.Mathematics;
using EduSphere.Core.Persistence;
using Xunit;

namespace EduSphere.Core.Tests;

public class GraphObjectTests
{
    private static GraphObject Graph(string text = "x") =>
        new(MathExpression.Parse(text), new(100, 100), 10, 5);

    private static LessonDocument Lesson(GraphObject graph)
    {
        var lesson = new LessonDocument("Graphs");
        lesson.Pages[0].Layers[0].Add(graph);
        return lesson;
    }

    [Fact]
    public void CurveIsMappedToBoard()
    {
        var curve = Assert.Single(Graph().Curves());

        Assert.Equal(new Vector2D(50, 150), curve[0]);
        Assert.Equal(new Vector2D(150, 50), curve[^1]);
    }

    [Fact]
    public void BoundsCoverTheAxes()
    {
        var bounds = Graph().Bounds;

        Assert.Equal(new Vector2D(50, 50), bounds.Min);
        Assert.Equal(new Vector2D(150, 150), bounds.Max);
    }

    [Fact]
    public void GraphSurvivesSaveAndLoad()
    {
        string json = LessonSerializer.Serialize(Lesson(Graph("x*x")));

        var loaded = LessonSerializer.Deserialize(json);
        var graph = Assert.IsType<GraphObject>(loaded.Pages[0].Layers[0].Objects[0]);

        Assert.Equal("x*x", graph.Expression.Text);
        Assert.Equal(10, graph.Unit, 9);
    }

    [Fact]
    public void DamagedExpressionIsRejected()
    {
        string json = LessonSerializer.Serialize(Lesson(Graph("x*x")))
            .Replace("x*x", "x*)");

        Assert.Throws<InvalidDataException>(
            () => { LessonSerializer.Deserialize(json); });
    }

    [Fact]
    public void ZeroUnitIsRejected() =>
        Assert.Throws<ArgumentOutOfRangeException>(() =>
        {
            _ = new GraphObject(MathExpression.Parse("x"), Vector2D.Zero, 0);
        });

    private static JsonElement Send(BoardSession session, string type, object? payload = null)
    {
        string reply = session.Handle(
            JsonSerializer.Serialize(new { id = 1, type, payload }));

        using var document = JsonDocument.Parse(reply);
        return document.RootElement.Clone();
    }

    private static JsonElement AddGraph(string expression)
    {
        var session = new BoardSession("unused.edus");
        var page = Send(session, "getState").GetProperty("result")
            .GetProperty("lesson").GetProperty("pages")[0];

        return Send(session, "addObject", new
        {
            pageId = page.GetProperty("id").GetGuid(),
            layerId = page.GetProperty("layers")[0].GetProperty("id").GetGuid(),
            @object = new
            {
                type = "graph",
                id = Guid.NewGuid(),
                transform = new double[] { 1, 0, 0, 1, 0, 0 },
                expression,
                x = 100,
                y = 100,
                unit = 20,
                range = 10
            }
        });
    }

    [Fact]
    public void BridgeReturnsCurvePoints()
    {
        var graphs = AddGraph("sin(x)").GetProperty("result").GetProperty("graphs");

        var graph = Assert.Single(graphs.EnumerateObject().ToArray());
        Assert.True(graph.Value[0].GetArrayLength() > 100);
    }

    [Fact]
    public void BridgeRejectsBadExpression() =>
        Assert.False(AddGraph("x+").GetProperty("ok").GetBoolean());
}