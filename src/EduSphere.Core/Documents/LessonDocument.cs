namespace EduSphere.Core.Documents;

public sealed class LessonDocument
{
    private readonly List<Page> _pages = [];

    public LessonDocument(string title)
    {
        Title = title;
        AddPage();
    }

    public string Title { get; set; }
    public IReadOnlyList<Page> Pages => _pages.AsReadOnly();

    public Page AddPage()
    {
        var page = new Page($"Page {_pages.Count + 1}");
        _pages.Add(page);
        return page;
    }

    public bool RemovePage(Guid id)
    {
        if (_pages.Count == 1)
            throw new InvalidOperationException("A lesson needs at least one page.");

        return _pages.RemoveAll(p => p.Id == id) > 0;
    }

    /// <summary>Used when loading a saved lesson.</summary>
    internal void RestorePages(IReadOnlyCollection<Page> pages)
    {
        if (pages.Count == 0)
            throw new InvalidOperationException("A lesson needs at least one page.");

        _pages.Clear();
        _pages.AddRange(pages);
    }
}