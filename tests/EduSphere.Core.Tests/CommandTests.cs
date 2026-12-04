using EduSphere.Core.Commands;
using EduSphere.Core.Documents;
using EduSphere.Core.Geometry;
using Xunit;

namespace EduSphere.Core.Tests;

public class CommandTests
{
    private readonly Layer _layer = new("L");
    private readonly CommandHistory _history = new();

    private static LineObject Line() =>
        new(new LineSegment2D(new(0, 0), new(1, 1)));

    [Fact]
    public void AddCanBeUndoneAndRedone()
    {
        var line = Line();
        _history.Execute(new AddObjectCommand(_layer, line));

        _history.Undo();
        Assert.Empty(_layer.Objects);

        _history.Redo();
        Assert.Same(line, Assert.Single(_layer.Objects));
    }

    [Fact]
    public void UndoRemoveRestoresDrawingOrder()
    {
        var first = Line();
        var second = Line();
        var third = Line();
        _layer.Add(first);
        _layer.Add(second);
        _layer.Add(third);

        _history.Execute(new RemoveObjectCommand(_layer, second.Id));
        _history.Undo();

        Assert.Equal(1, _layer.IndexOf(second.Id));
    }

    [Fact]
    public void FailedCommandIsNotRecorded()
    {
        Assert.Throws<InvalidOperationException>(
            () => { _history.Execute(new RemoveObjectCommand(_layer, Guid.NewGuid())); });

        Assert.False(_history.CanUndo);
    }

    [Fact]
    public void TransformCanBeUndone()
    {
        var line = Line();
        var move = Transform2D.Translation(new(5, 0));

        _history.Execute(new TransformObjectCommand(line, move));
        Assert.Equal(new Vector2D(5, 0), line.Bounds.Min);

        _history.Undo();
        Assert.Equal(Transform2D.Identity, line.Transform);
    }

    [Fact]
    public void CompositeUndoesAsOneStep()
    {
        _history.Execute(new CompositeCommand("Add two",
            new AddObjectCommand(_layer, Line()),
            new AddObjectCommand(_layer, Line())));

        _history.Undo();

        Assert.Empty(_layer.Objects);
        Assert.False(_history.CanUndo);
    }

    [Fact]
    public void FailedCompositeRollsBack()
    {
        var composite = new CompositeCommand("Broken",
            new AddObjectCommand(_layer, Line()),
            new RemoveObjectCommand(_layer, Guid.NewGuid()));

        Assert.Throws<InvalidOperationException>(() => { _history.Execute(composite); });
        Assert.Empty(_layer.Objects);
    }

    [Fact]
    public void NewCommandClearsRedo()
    {
        _history.Execute(new AddObjectCommand(_layer, Line()));
        _history.Undo();
        _history.Execute(new AddObjectCommand(_layer, Line()));

        Assert.False(_history.CanRedo);
    }

    [Fact]
    public void EmptyHistoryDoesNothing()
    {
        Assert.False(_history.Undo());
        Assert.False(_history.Redo());
    }

    [Fact]
    public void OldestCommandIsDroppedAtLimit()
    {
        var history = new CommandHistory(limit: 2);
        for (int i = 0; i < 3; i++)
            history.Execute(new AddObjectCommand(_layer, Line()));

        Assert.True(history.Undo());
        Assert.True(history.Undo());
        Assert.False(history.Undo());
        Assert.Single(_layer.Objects);
    }

    [Fact]
    public void ChangedIsRaisedForEveryChange()
    {
        int count = 0;
        _history.Changed += () => count++;

        _history.Execute(new AddObjectCommand(_layer, Line()));
        _history.Undo();
        _history.Redo();

        Assert.Equal(3, count);
    }
}