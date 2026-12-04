using EduSphere.Core.Mathematics;
using Xunit;

namespace EduSphere.Core.Tests;

public class MathTests
{
    [Theory]
    [InlineData("2+3*4", 0, 14)]
    [InlineData("2x^2 + 3", 2, 11)]
    [InlineData("-x^2", 3, -9)]
    [InlineData("2^3^2", 0, 512)]
    [InlineData("(x+1)(x-1)", 4, 15)]
    [InlineData("sqrt(16)+abs(-2)", 0, 6)]
    [InlineData("8/4/2", 0, 1)]
    [InlineData("2^-1", 0, 0.5)]
    [InlineData("sin(pi/2)", 0, 1)]
    [InlineData("ln(e)", 0, 1)]
    public void EvaluatesExpression(string text, double x, double expected) =>
        Assert.Equal(expected, MathExpression.Parse(text).Evaluate(x), 9);

    [Theory]
    [InlineData("")]
    [InlineData("2+")]
    [InlineData("(x")]
    [InlineData("y+1")]
    [InlineData("2 3")]
    public void RejectsInvalidExpression(string text) =>
        Assert.Throws<FormatException>(() => { MathExpression.Parse(text); });

    private static IReadOnlyList<IReadOnlyList<Core.Geometry.Vector2D>> Graph(
        string text, double yMin = -10, double yMax = 10) =>
        GraphSampler.Sample(MathExpression.Parse(text), -4, 4, yMin, yMax);

    [Fact]
    public void ParabolaIsOnePiece() =>
        Assert.Equal(500, Assert.Single(Graph("x^2", -1, 20)).Count);

    [Fact]
    public void ReciprocalBreaksAtZero() =>
        Assert.Equal(2, Graph("1/x").Count);

    [Fact]
    public void SquareRootSkipsNegativeValues() =>
        Assert.True(Assert.Single(Graph("sqrt(x)"))[0].X >= 0);

    [Fact]
    public void MeasuresRightAngle() =>
        Assert.Equal(90, Measure.AngleDegrees(new(1, 0), new(0, 0), new(0, 5)), 9);

    [Fact]
    public void AngleWithoutSideThrows() =>
        Assert.Throws<ArgumentException>(
            () => { Measure.AngleDegrees(new(0, 0), new(0, 0), new(1, 1)); });
}