using EduSphere.Core.Documents;

namespace EduSphere.Core.Commands;

/// <summary>Replaces a stroke with what is left after erasing.</summary>
public sealed class EraseStrokeCommand(
    Layer layer, StrokeObject original, IReadOnlyList<StrokeObject> pieces) : IBoardCommand
{
    private int _index;

    public string Name => "Erase";

    public void Execute()
    {
        _index = layer.IndexOf(original.Id);
        if (_index < 0)
            throw new InvalidOperationException("The stroke is not in this layer.");

        layer.Remove(original.Id);

        for (int i = 0; i < pieces.Count; i++)
            layer.Insert(_index + i, pieces[i]);
    }

    public void Undo()
    {
        foreach (var piece in pieces)
            layer.Remove(piece.Id);

        layer.Insert(_index, original);
    }
}