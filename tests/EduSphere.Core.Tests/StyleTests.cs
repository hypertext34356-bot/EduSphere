using System.Text.Json;
using EduSphere.Core.Bridge;
using EduSphere.Core.Documents;
using EduSphere.Core.Geometry;
using EduSphere.Core.Ink;
using EduSphere.Core.Persistence;
using Xunit;

namespace EduSphere.Core.Tests;

public class StyleTests
{
    [Theory]
    [InlineData("red")]
    [InlineData("")]
    [InlineData("#12345")]
    [InlineData("#1234567")]
    [InlineData("#gggggg")]
    [InlineData("#aabbcc\n")]
    [InlineData("url(javascript:alert(1))")]
    public void OnlySixDigitHexIsAccepted(string colour) =>
        Assert.Throws<ArgumentException>(() => InkColour.Validate(colour));

    [Fact]
    public void AutomaticIsNullAndCaseIsNormalised()
    {
        Assert.Null(InkColour.Validate(null));
        Assert.Equal("#ef4444", InkColour.Validate("#EF4444"));
    }

    [Theory]
    [InlineData(0)]
    [InlineData(0.1)]
    [InlineData(49)]
    [InlineData(double.NaN)]
    [InlineData(double.PositiveInfinity)]
    public void ThicknessOutsideTheRangeIsRejected(double width) =>
        Assert.Throws<ArgumentOutOfRangeException>(
            () => new StrokeObject([new(0, 0)], width));

    [Fact]
    public void TooManyPointsAreRejected() =>
        Assert.Throws<ArgumentException>(() => new StrokeObject(
            Enumerable.Repeat(new Vector2D(0, 0), StrokeObject.MaxPoints + 1)));

    [Fact]
    public void SavingKeepsColourAndThickness()
    {
        var lesson = new LessonDocument("Style");
        var layer = lesson.Pages[0].Layers[0];

        layer.Add(new StrokeObject([new(0, 0), new(5, 5)], 8) { Colour = "#ef4444" });
        layer.Add(new CircleObject(new Circle2D(new(5, 5), 3))
        {
            Colour = "#3b82f6",
            Thickness = 14
        });
        layer.Add(new LineObject(new LineSegment2D(new(0, 0), new(2, 2))));

        var loaded = LessonSerializer
            .Deserialize(LessonSerializer.Serialize(lesson))
            .Pages[0].Layers[0].Objects;

        Assert.Equal("#ef4444", loaded[0].Colour);
        Assert.Equal(8, loaded[0].Thickness);
        Assert.Equal("#3b82f6", loaded[1].Colour);
        Assert.Equal(14, loaded[1].Thickness);
        Assert.Null(loaded[2].Colour);
        Assert.Equal(3, loaded[2].Thickness);
    }

    [Fact]
    public void FilesWrittenBeforeColoursStillLoad()
    {
        const string json = """
            {"version":1,"title":"Old","pages":[{"id":"11111111-1111-1111-1111-111111111111",
            "name":"Page 1","layers":[{"id":"22222222-2222-2222-2222-222222222222",
            "name":"Layer 1","isVisible":true,"objects":[{"type":"stroke",
            "id":"33333333-3333-3333-3333-333333333333","transform":[1,0,0,1,0,0],
            "width":3,"points":[0,0,5,5]}]}]}]}
            """;

        var item = LessonSerializer.Deserialize(json).Pages[0].Layers[0].Objects[0];

        Assert.Null(item.Colour);
        Assert.Equal(3, item.Thickness);
    }

    [Fact]
    public void AFileWithAnInvalidColourIsRejected()
    {
        const string json = """
            {"version":1,"title":"Bad","pages":[{"id":"11111111-1111-1111-1111-111111111111",
            "name":"Page 1","layers":[{"id":"22222222-2222-2222-2222-222222222222",
            "name":"Layer 1","isVisible":true,"objects":[{"type":"stroke",
            "id":"33333333-3333-3333-3333-333333333333","transform":[1,0,0,1,0,0],
            "width":3,"colour":"red","points":[0,0,5,5]}]}]}]}
            """;

        Assert.Throws<InvalidDataException>(() => LessonSerializer.Deserialize(json));
    }

    [Fact]
    public void ErasedPiecesKeepTheirColourAndWidth()
    {
        var stroke = new StrokeObject([new(0, 0), new(100, 0)], 4) { Colour = "#ef4444" };

        var pieces = StrokeEraser.Erase(stroke, new Vector2D(50, 0), 5);

        Assert.NotNull(pieces);
        Assert.Equal(2, pieces!.Count);
        Assert.All(pieces, piece =>
        {
            Assert.Equal("#ef4444", piece.Colour);
            Assert.Equal(4, piece.Width);
        });
    }

    [Fact]
    public void TheBridgeRejectsABadColourAndAcceptsAGoodOne()
    {
        var session = new BoardSession(
            Path.Combine(Path.GetTempPath(), "edusphere-style-test.edus"));

        using var state = JsonDocument.Parse(session.Handle("""{"id":1,"type":"getState"}"""));
        var page = state.RootElement.GetProperty("result")
            .GetProperty("lesson").GetProperty("pages")[0];
        string pageId = page.GetProperty("id").GetString()!;
        string layerId = page.GetProperty("layers")[0].GetProperty("id").GetString()!;

        string Add(string colourField) => session.Handle($$"""
            {"id":2,"type":"addObject","payload":{"pageId":"{{pageId}}","layerId":"{{layerId}}",
            "object":{"type":"stroke","id":"{{Guid.NewGuid()}}","transform":[1,0,0,1,0,0],
            "width":4,{{colourField}}"points":[0,0,5,5]}
            }
            }
            """);

        Assert.Contains("\"ok\":false", Add("\"colour\":\"red\","));
        Assert.Contains("\"ok\":true", Add("\"colour\":\"#ef4444\","));
        Assert.Contains("\"ok\":true", Add(""));
    }
}
