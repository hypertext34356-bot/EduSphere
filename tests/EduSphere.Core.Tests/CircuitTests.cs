using EduSphere.Core.Simulation;
using Xunit;

namespace EduSphere.Core.Tests;

public class CircuitTests
{
    private static CircuitComponent Battery(double volts = 12) =>
        CircuitComponent.Battery("B", "p", "0", volts);

    private static CircuitComponent R(string id, string a, string b, double ohms) =>
        CircuitComponent.Resistor(id, a, b, ohms);

    private static IReadOnlyDictionary<string, ComponentReading> Solve(
        params CircuitComponent[] parts) => CircuitSolver.Solve(parts);

    [Fact]
    public void OhmsLaw()
    {
        var result = Solve(Battery(), R("R1", "p", "0", 6));

        Assert.Equal(12, result["R1"].Voltage, 6);
        Assert.Equal(2, result["R1"].Current, 6);
        Assert.Equal(24, result["R1"].Power, 6);
    }

    [Fact]
    public void SeriesResistorsShareCurrent()
    {
        var result = Solve(Battery(), R("R1", "p", "m", 2), R("R2", "m", "0", 4));

        Assert.Equal(2, result["R1"].Current, 6);
        Assert.Equal(2, result["R2"].Current, 6);
        Assert.Equal(4, result["R1"].Voltage, 6);
        Assert.Equal(8, result["R2"].Voltage, 6);
    }

    [Fact]
    public void ParallelCurrentsAddUp()
    {
        var result = Solve(Battery(), R("R1", "p", "0", 6), R("R2", "p", "0", 3));

        Assert.Equal(2, result["R1"].Current, 6);
        Assert.Equal(4, result["R2"].Current, 6);
        Assert.Equal(-6, result["B"].Current, 6);
    }

    [Fact]
    public void PowerIsConserved()
    {
        var result = Solve(Battery(),
            R("R1", "p", "m", 5), R("R2", "m", "0", 10), R("R3", "m", "0", 20));

        Assert.Equal(0, result.Values.Sum(r => r.Power), 6);
    }

    [Fact]
    public void AmmeterReadsSeriesCurrent()
    {
        var result = Solve(Battery(),
            CircuitComponent.Ammeter("A", "p", "m"), R("R1", "m", "0", 4));

        Assert.Equal(3, result["A"].Current, 6);
        Assert.Equal(0, result["A"].Voltage, 6);
    }

    [Fact]
    public void OpenSwitchStopsCurrent()
    {
        var result = Solve(Battery(),
            CircuitComponent.Switch("S", "p", "m", closed: false),
            R("R1", "m", "0", 6));

        Assert.Equal(0, result["R1"].Current, 6);
        Assert.Equal(12, result["S"].Voltage, 6);
    }

    [Fact]
    public void ClosedSwitchAllowsCurrent()
    {
        var result = Solve(Battery(),
            CircuitComponent.Switch("S", "p", "m", closed: true),
            R("R1", "m", "0", 6));

        Assert.Equal(2, result["R1"].Current, 6);
    }

    [Fact]
    public void BalancedBridgeHasNoMiddleCurrent()
    {
        var result = Solve(Battery(10),
            R("R1", "p", "m", 10), R("R2", "m", "0", 20),
            R("R3", "p", "n", 30), R("R4", "n", "0", 60),
            CircuitComponent.Ammeter("A", "m", "n"));

        Assert.Equal(0, result["A"].Current, 6);
    }

    [Fact]
    public void ShortCircuitIsReported() =>
        Assert.Throws<InvalidOperationException>(
            () => { Solve(Battery(), CircuitComponent.Ammeter("A", "p", "0")); });

    [Fact]
    public void ZeroResistanceIsRejected() =>
        Assert.Throws<ArgumentOutOfRangeException>(
            () => { Solve(Battery(), R("R1", "p", "0", 0)); });

    [Fact]
    public void DuplicateIdIsRejected() =>
        Assert.Throws<ArgumentException>(
            () => { Solve(R("R1", "a", "b", 1), R("R1", "b", "c", 1)); });
}