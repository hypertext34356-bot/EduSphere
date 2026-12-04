using EduSphere.Core.Documents;
using EduSphere.Core.Geometry;
using EduSphere.Core.Selection;
using Xunit;

namespace EduSphere.Core.Tests;

public class SelectionTests
{
    private readonly Page _page = new("P");
    private Layer Layer => _page.Layers[0];

    private static LineObject Line() =>
        new(new LineSegment2D(new(0, 0), new(10, 0)));

    private static CircleObject Circle(double x = 0, double y = 0, double r = 5) =>
        new(new Circle2D(new(x, y), r));

    private BoardObject? Hit(double x, double y) =>
        HitTester.HitTest(_page, new Vector2D(x, y));

    [Fact]
    public void PicksNearbyLine()
    {
        var line = Line();
        Layer.Add(line);

        Assert.Same(line, Hit(5, 3));
    }

    [Fact]
    public void MissesDistantLine()
    {
        Layer.Add(Line());

        Assert.Null(Hit(5, 20));
    }

    [Fact]
    public void PicksInsideCircle()
    {
        var circle = Circle(r: 50);
        Layer.Add(circle);

        Assert.Same(circle, Hit(10, 10));
    }

    [Fact]
    public void TopmostObjectWins()
    {
        Layer.Add(Circle());
        var top = Circle();
        Layer.Add(top);

        Assert.Same(top, Hit(0, 0));
    }

    [Fact]
    public void UpperLayerWins()
    {
        var upper = Circle();
        _page.AddLayer("Upper").Add(upper);
        Layer.Add(Circle());

        Assert.Same(upper, Hit(0, 0));
    }

    [Fact]
    public void HiddenLayerIsIgnored()
    {
        Layer.Add(Circle());
        Layer.IsVisible = false;

        Assert.Null(Hit(0, 0));
    }

    [Fact]
    public void UsesTransformedPosition()
    {
        var circle = Circle();
        circle.Transform = Transform2D.Translation(new(100, 0));
        Layer.Add(circle);

        Assert.Same(circle, Hit(100, 0));
        Assert.Null(Hit(0, 0));
    }

    [Fact]
    public void HandlesStretchedCircle()
    {
        var circle = Circle();
        circle.Transform = Transform2D.Scaling(4, 1);
        Layer.Add(circle);

        Assert.Same(circle, Hit(18, 0));
        Assert.Null(Hit(0, 12));
    }

    [Fact]
    public void ThickStrokeIsEasierToPick()
    {
        var stroke = new StrokeObject([new(0, 0), new(10, 0)], 20);
        Layer.Add(stroke);

        Assert.Same(stroke, Hit(5, 12));
    }

    [Fact]
    public void SinglePointStrokeCanBePicked()
    {
        var dot = new StrokeObject([new(5, 5)]);
        Layer.Add(dot);

        Assert.Same(dot, Hit(6, 5));
    }

    [Fact]
    public void AreaSelectsOnlyFullyEnclosedObjects()
    {
        var inside = Circle(20, 20);
        var crossing = Circle(50, 20);
        Layer.Add(inside);
        Layer.Add(crossing);

        var area = BoundingBox2D.FromPoints([new(0, 0), new(50, 50)]);

        Assert.Same(inside, Assert.Single(HitTester.HitTestArea(_page, area)));
    }
}