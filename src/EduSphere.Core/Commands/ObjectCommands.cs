using EduSphere.Core.Documents;
using EduSphere.Core.Geometry;

namespace EduSphere.Core.Commands;

public sealed class AddObjectCommand(Layer layer, BoardObject item) : IBoardCommand
{
    public string Name => "Add object";
    public void Execute() => layer.Add(item);
    public void Undo() => layer.Remove(item.Id);
}

public sealed class RemoveObjectCommand(Layer layer, Guid objectId) : IBoardCommand
{
    private BoardObject? _removed;
    private int _index;

    public string Name => "Remove object";

    public void Execute()
    {
        _index = layer.IndexOf(objectId);
        if (_index < 0)
            throw new InvalidOperationException("The object is not in this layer.");

        _removed = layer.Objects[_index];
        layer.Remove(objectId);
    }

    public void Undo() => layer.Insert(_index, _removed!);
}

/// <summary>Applies a move, rotation or scale on top of the current transform.</summary>
public sealed class TransformObjectCommand(BoardObject item, Transform2D change) : IBoardCommand
{
    private Transform2D _previous;

    public string Name => "Transform object";

    public void Execute()
    {
        _previous = item.Transform;
        item.Transform = _previous.Then(change);
    }

    public void Undo() => item.Transform = _previous;
}

/// <summary>Several changes that undo and redo as one.</summary>
public sealed class CompositeCommand(string name, params IBoardCommand[] commands) : IBoardCommand
{
    public string Name => name;

    public void Execute()
    {
        int done = 0;
        try
        {
            foreach (var command in commands)
            {
                command.Execute();
                done++;
            }
        }
        catch
        {
            for (int i = done - 1; i >= 0; i--)
                commands[i].Undo();
            throw;
        }
    }

    public void Undo()
    {
        for (int i = commands.Length - 1; i >= 0; i--)
            commands[i].Undo();
    }
}