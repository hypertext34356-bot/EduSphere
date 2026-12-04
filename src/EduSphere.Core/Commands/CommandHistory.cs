namespace EduSphere.Core.Commands;

public sealed class CommandHistory
{
    private readonly List<IBoardCommand> _undo = [];
    private readonly Stack<IBoardCommand> _redo = new();
    private readonly int _limit;

    public CommandHistory(int limit = 200)
    {
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(limit);
        _limit = limit;
    }

    /// <summary>Raised after any change; autosave will use this.</summary>
    public event Action? Changed;

    public bool CanUndo => _undo.Count > 0;
    public bool CanRedo => _redo.Count > 0;

    public void Execute(IBoardCommand command)
    {
        ArgumentNullException.ThrowIfNull(command);

        command.Execute();
        Record(command);
        _redo.Clear();
        Changed?.Invoke();
    }

    public bool Undo()
    {
        if (!CanUndo)
            return false;

        var command = _undo[^1];
        command.Undo();
        _undo.RemoveAt(_undo.Count - 1);
        _redo.Push(command);
        Changed?.Invoke();
        return true;
    }

    public bool Redo()
    {
        if (!CanRedo)
            return false;

        var command = _redo.Peek();
        command.Execute();
        _redo.Pop();
        Record(command);
        Changed?.Invoke();
        return true;
    }

    private void Record(IBoardCommand command)
    {
        _undo.Add(command);
        if (_undo.Count > _limit)
            _undo.RemoveAt(0);
    }
}