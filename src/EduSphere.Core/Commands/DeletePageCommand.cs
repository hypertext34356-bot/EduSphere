
using EduSphere.Core.Documents;

namespace EduSphere.Core.Commands;

/// <summary>
/// Deletes a lesson page and supports undo and redo.
/// </summary>
public sealed class DeletePageCommand : IBoardCommand
{
    private readonly LessonDocument _document;
    private readonly Page _page;
    private readonly int _originalIndex;

    public DeletePageCommand(LessonDocument document, Guid pageId)
    {
        ArgumentNullException.ThrowIfNull(document);

        _document = document;

        _originalIndex = document.Pages
            .ToList()
            .FindIndex(page => page.Id == pageId);

        if (_originalIndex < 0)
            throw new InvalidOperationException("Page not found.");

        if (document.Pages.Count <= 1)
            throw new InvalidOperationException(
                "A lesson must have at least one page.");

        _page = document.Pages[_originalIndex];
    }

    public string Name => "Delete page";

    public void Execute()
    {
        if (!_document.RemovePage(_page.Id))
            throw new InvalidOperationException("Page not found.");
    }

    public void Undo()
    {
        var pages = _document.Pages.ToList();

        pages.Insert(
            Math.Min(_originalIndex, pages.Count),
            _page);

        _document.RestorePages(pages);
    }
}
