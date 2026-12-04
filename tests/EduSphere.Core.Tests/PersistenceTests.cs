using EduSphere.Core.Commands;
using EduSphere.Core.Documents;
using EduSphere.Core.Geometry;
using EduSphere.Core.Persistence;
using Xunit;

namespace EduSphere.Core.Tests;

public class PersistenceTests
{
    private static LessonDocument Sample()
    {
        var lesson = new LessonDocument("Optics");
        var layer = lesson.Pages[0].Layers[0];

        layer.Add(new StrokeObject([new(1, 2), new(3, 4)], 5));
        layer.Add(new LineObject(new LineSegment2D(new(0, 0), new(2, 2))));
        layer.Add(new CircleObject(new Circle2D(new(5, 5), 3)));
        layer.Add(new PolygonObject(new Polygon2D([new(0, 0), new(4, 0), new(0, 3)])));
        layer.Add(new TextObject("Lens", new(1, 1), new(40, 10)));
        layer.Objects[2].Transform = Transform2D.Translation(new(10, 20));

        var hidden = lesson.AddPage().AddLayer("Answers");
        hidden.IsVisible = false;

        return lesson;
    }

    private static LessonDocument RoundTrip(LessonDocument lesson) =>
        LessonSerializer.Deserialize(LessonSerializer.Serialize(lesson));

    [Fact]
    public void KeepsTitlePagesAndLayers()
    {
        var loaded = RoundTrip(Sample());

        Assert.Equal("Optics", loaded.Title);
        Assert.Equal(2, loaded.Pages.Count);
        Assert.Equal("Answers", loaded.Pages[1].Layers[1].Name);
        Assert.False(loaded.Pages[1].Layers[1].IsVisible);
    }

    [Fact]
    public void KeepsObjectTypesIdsAndOrder()
    {
        var original = Sample();
        var before = original.Pages[0].Layers[0].Objects;
        var after = RoundTrip(original).Pages[0].Layers[0].Objects;

        Assert.Equal(before.Select(o => o.Id), after.Select(o => o.Id));
        Assert.Equal(before.Select(o => o.GetType()), after.Select(o => o.GetType()));
    }

    [Fact]
    public void KeepsGeometryAndTransform()
    {
        var objects = RoundTrip(Sample()).Pages[0].Layers[0].Objects;
        var circle = Assert.IsType<CircleObject>(objects[2]);

        Assert.Equal(3, circle.Circle.Radius, 9);
        Assert.Equal(new Vector2D(12, 22), circle.Bounds.Min);
    }

    [Fact]
    public void SavesAndLoadsFile()
    {
        var folder = Directory.CreateTempSubdirectory();
        try
        {
            string path = Path.Combine(folder.FullName, "lesson.edus");
            var lesson = Sample();

            LessonSerializer.Save(lesson, path);
            lesson.Title = "Updated";
            LessonSerializer.Save(lesson, path);

            Assert.Equal("Updated", LessonSerializer.Load(path).Title);
            Assert.False(File.Exists(path + ".tmp"));
        }
        finally
        {
            folder.Delete(recursive: true);
        }
    }

    [Fact]
    public void NewerVersionIsRejected() =>
        Assert.Throws<InvalidDataException>(() =>
        {
            LessonSerializer.Deserialize("""{"version":99,"title":"x","pages":[]}""");
        });

    [Fact]
    public void CorruptTextIsRejected() =>
        Assert.Throws<InvalidDataException>(
            () => { LessonSerializer.Deserialize("not a lesson"); });

    [Fact]
    public void MissingFieldsAreRejected() =>
        Assert.Throws<InvalidDataException>(
            () => { LessonSerializer.Deserialize("""{"version":1}"""); });

    [Fact]
    public void AutoSaverSavesOnlyAfterChanges()
    {
        var folder = Directory.CreateTempSubdirectory();
        try
        {
            string path = Path.Combine(folder.FullName, "auto.edus");
            var lesson = new LessonDocument("Auto");
            var history = new CommandHistory();
            using var saver = new AutoSaver(lesson, history, path);

            Assert.False(saver.SaveIfNeeded());

            history.Execute(new AddObjectCommand(
                lesson.Pages[0].Layers[0],
                new CircleObject(new Circle2D(Vector2D.Zero, 1))));

            Assert.True(saver.SaveIfNeeded());
            Assert.True(File.Exists(path));
            Assert.False(saver.SaveIfNeeded());
        }
        finally
        {
            folder.Delete(recursive: true);
        }
    }
}