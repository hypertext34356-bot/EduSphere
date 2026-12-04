using EduSphere.Core.Documents;

namespace EduSphere.Core.Commands;

/// <summary>
/// Renames a lesson page and supports undo and redo.
/// </summary>
public sealed class RenamePageCommand : IBoardCommand
{
    public const int MaximumNameLength = 80;

    private readonly Page _page;
    private readonly string _previousName;
    private readonly string _newName;

    public RenamePageCommand(Page page, string name)
    {
        ArgumentNullException.ThrowIfNull(page);
        ArgumentNullException.ThrowIfNull(name);

        var normalizedName = name.Trim();

        if (normalizedName.Length == 0)
            throw new ArgumentException(
                "Page name cannot be empty.",
                nameof(name));

        if (normalizedName.Length > MaximumNameLength)
            throw new ArgumentException(
                $"Page name cannot exceed {MaximumNameLength} characters.",
                nameof(name));

        _page = page;
        _previousName = page.Name;
        _newName = normalizedName;
    }

    public string Name => "Rename page";

    public void Execute()
    {
        _page.Name = _newName;
    }

    public void Undo()
    {
        _page.Name = _previousName;
    }
}