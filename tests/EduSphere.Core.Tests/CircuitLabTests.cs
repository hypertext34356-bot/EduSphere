using EduSphere.Core.Simulation;
using Xunit;

namespace EduSphere.Core.Tests;

public class CircuitLabTests
{
    private static LabPart Battery => new("B", "battery", "a", "d", 12);
    private static LabPart Resistor => new("R", "resistor", "b", "c", 6);
    private static LabPart Top => new("W1", "wire", "a", "b");
    private static LabPart Bottom => new("W2", "wire", "c", "d");

    [Fact]
    public void WiresJoinPoints()
    {
        var result = CircuitLab.Solve([Battery, Top, Resistor, Bottom]);

        Assert.Equal(2, result["R"].Current, 6);
    }

    [Fact]
    public void WiresHaveNoReadings()
    {
        var result = CircuitLab.Solve([Battery, Top, Resistor, Bottom]);

        Assert.Equal(2, result.Count);
    }

    [Fact]
    public void WireAcrossBatteryIsAShortCircuit() =>
        Assert.Throws<InvalidOperationException>(
            () => { CircuitLab.Solve([Battery, new("W", "wire", "a", "d")]); });

    [Fact]
    public void BypassedAmmeterReadsZero()
    {
        var result = CircuitLab.Solve([new("A", "ammeter", "a", "b"), Top]);

        Assert.Equal(0, result["A"].Current, 9);
    }

    [Fact]
    public void OpenSwitchStopsCurrent()
    {
        var result = CircuitLab.Solve(
        [
            Battery, new("S", "switch", "a", "b", Closed: false), Resistor, Bottom
        ]);

        Assert.Equal(0, result["R"].Current, 6);
    }

    [Fact]
    public void UnknownPartThrows() =>
        Assert.Throws<ArgumentException>(
            () => { CircuitLab.Solve([new("X", "lamp", "a", "b")]); });
}