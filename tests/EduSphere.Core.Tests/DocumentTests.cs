using EduSphere.Core.Documents;
using EduSphere.Core.Geometry;
using Xunit;

namespace EduSphere.Core.Tests;

public class DocumentTests
{
    private static LineObject Line() =>
        new(new LineSegment2D(new(0, 0), new(1, 1)));

    [Fact]
    public void NewLessonHasOnePageAndOneLayer()
    {
        var lesson = new LessonDocument("Physics");

        var page = Assert.Single(lesson.Pages);
        Assert.Single(page.Layers);
    }

    [Fact]
    public void AddedObjectCanBeFound()
    {
        var page = new Page("P");
        var line = Line();
        page.Layers[0].Add(line);

        Assert.Same(line, page.FindObject(line.Id));
    }

    [Fact]
    public void DuplicateObjectIsRejected()
    {
        var layer = new Layer("L");
        var line = Line();
        layer.Add(line);

        Assert.Throws<InvalidOperationException>(() => { layer.Add(line); });
    }

    [Fact]
    public void ObjectCanBeRemoved()
    {
        var layer = new Layer("L");
        var line = Line();
        layer.Add(line);

        Assert.True(layer.Remove(line.Id));
        Assert.Empty(layer.Objects);
    }

    [Fact]
    public void InsertControlsDrawingOrder()
    {
        var layer = new Layer("L");
        var first = Line();
        var second = Line();
        layer.Add(first);
        layer.Insert(0, second);

        Assert.Equal(0, layer.IndexOf(second.Id));
        Assert.Equal(1, layer.IndexOf(first.Id));
    }

    [Fact]
    public void TransformMovesBounds()
    {
        var line = Line();
        line.Transform = Transform2D.Translation(new(5, 5));

        Assert.Equal(new Vector2D(5, 5), line.Bounds.Min);
        Assert.Equal(new Vector2D(6, 6), line.Bounds.Max);
    }

    [Fact]
    public void LastPageCannotBeRemoved()
    {
        var lesson = new LessonDocument("Maths");

        Assert.Throws<InvalidOperationException>(
            () => { lesson.RemovePage(lesson.Pages[0].Id); });
    }

    [Fact]
    public void LastLayerCannotBeRemoved()
    {
        var page = new Page("P");

        Assert.Throws<InvalidOperationException>(
            () => { page.RemoveLayer(page.Layers[0].Id); });
    }

    [Fact]
    public void HiddenLayersAreIgnoredInContentBounds()
    {
        var page = new Page("P");
        page.Layers[0].Add(Line());

        var hidden = page.AddLayer("Hidden");
        hidden.Add(new CircleObject(new Circle2D(new(50, 50), 5)));
        hidden.IsVisible = false;

        var bounds = page.ContentBounds();

        Assert.NotNull(bounds);
        Assert.Equal(new Vector2D(1, 1), bounds.Value.Max);
    }

    [Fact]
    public void EmptyStrokeIsRejected() =>
        Assert.Throws<ArgumentException>(() => { _ = new StrokeObject([]); });
}