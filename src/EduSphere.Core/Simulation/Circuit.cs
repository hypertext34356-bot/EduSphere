namespace EduSphere.Core.Simulation;

public enum ComponentKind { Resistor, Battery, Ammeter, Switch }

/// <summary>
/// A part connected between two named points. For a battery,
/// NodeA is the positive terminal.
/// </summary>
public sealed record CircuitComponent(
    string Id, ComponentKind Kind, string NodeA, string NodeB,
    double Value = 0, bool IsClosed = true)
{
    public static CircuitComponent Resistor(string id, string a, string b, double ohms) =>
        new(id, ComponentKind.Resistor, a, b, ohms);

    public static CircuitComponent Battery(string id, string plus, string minus, double volts) =>
        new(id, ComponentKind.Battery, plus, minus, volts);

    public static CircuitComponent Ammeter(string id, string a, string b) =>
        new(id, ComponentKind.Ammeter, a, b);

    public static CircuitComponent Switch(string id, string a, string b, bool closed) =>
        new(id, ComponentKind.Switch, a, b, IsClosed: closed);
}

/// <summary>
/// Voltage is NodeA minus NodeB. Current is positive from A to B through
/// the part. Power is positive when absorbed, negative when supplied.
/// </summary>
public sealed record ComponentReading(double Voltage, double Current)
{
    public double Power => Voltage * Current;
}