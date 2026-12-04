using System.Globalization;

namespace EduSphere.Core.Mathematics;

/// <summary>An expression in x, such as "2x^2 + sin(x)". Angles are in radians.</summary>
public sealed class MathExpression
{
    private readonly Func<double, double> _evaluate;

    private MathExpression(string text, Func<double, double> evaluate)
    {
        Text = text;
        _evaluate = evaluate;
    }

    public string Text { get; }

    public double Evaluate(double x = 0) => _evaluate(x);

    public static MathExpression Parse(string text)
    {
        ArgumentNullException.ThrowIfNull(text);

        if (text.Length > 500)
            throw new FormatException("The expression is too long.");

        return new MathExpression(text, new Parser(text).ParseAll());
    }

    private sealed class Parser(string text)
    {
        private int _position;

        public Func<double, double> ParseAll()
        {
            var result = Sum();

            if (Peek() != '\0')
                throw Error($"Unexpected '{Peek()}'");

            return result;
        }

        private Func<double, double> Sum()
        {
            var result = Product();

            while (Peek() is '+' or '-')
            {
                char op = text[_position++];
                var left = result;
                var right = Product();

                result = op == '+'
                    ? x => left(x) + right(x)
                    : x => left(x) - right(x);
            }

            return result;
        }

        private Func<double, double> Product()
        {
            var result = Unary();

            while (true)
            {
                char next = Peek();
                var left = result;

                if (next is '*' or '/')
                {
                    _position++;
                    var right = Unary();

                    result = next == '*'
                        ? x => left(x) * right(x)
                        : x => left(x) / right(x);
                }
                else if (next == '(' || char.IsLetter(next))
                {
                    // Implicit multiplication: 2x or (x+1)(x-1)
                    var right = Power();
                    result = x => left(x) * right(x);
                }
                else
                {
                    return result;
                }
            }
        }

        private Func<double, double> Unary()
        {
            if (Take('-'))
            {
                var value = Unary();
                return x => -value(x);
            }

            return Take('+') ? Unary() : Power();
        }

        private Func<double, double> Power()
        {
            var value = Primary();

            if (!Take('^'))
                return value;

            var exponent = Unary();
            return x => Math.Pow(value(x), exponent(x));
        }

        private Func<double, double> Primary()
        {
            char next = Peek();

            if (next == '(')
                return Bracketed();

            if (char.IsAsciiDigit(next) || next == '.')
                return Number();

            if (!char.IsLetter(next))
                throw Error("A number, x or bracket was expected");

            int start = _position;
            while (_position < text.Length && char.IsLetter(text[_position]))
                _position++;

            string name = text[start.._position].ToLowerInvariant();

            return name switch
            {
                "x" => x => x,
                "pi" or "π" => _ => Math.PI,
                "e" => _ => Math.E,
                "sin" => Call(Math.Sin),
                "cos" => Call(Math.Cos),
                "tan" => Call(Math.Tan),
                "sqrt" => Call(Math.Sqrt),
                "abs" => Call(Math.Abs),
                "ln" => Call(Math.Log),
                "log" => Call(Math.Log10),
                "exp" => Call(Math.Exp),
                _ => throw Error($"Unknown name '{name}'")
            };
        }

        private Func<double, double> Call(Func<double, double> function)
        {
            if (Peek() != '(')
                throw Error("A function needs brackets");

            var argument = Bracketed();
            return x => function(argument(x));
        }

        private Func<double, double> Bracketed()
        {
            if (!Take('('))
                throw Error("'(' was expected");

            var value = Sum();

            if (!Take(')'))
                throw Error("')' was expected");

            return value;
        }

        private Func<double, double> Number()
        {
            int start = _position;
            while (_position < text.Length &&
                   (char.IsAsciiDigit(text[_position]) || text[_position] == '.'))
                _position++;

            if (!double.TryParse(text[start.._position], NumberStyles.AllowDecimalPoint,
                    CultureInfo.InvariantCulture, out double number))
                throw Error("Invalid number");

            return _ => number;
        }

        private char Peek()
        {
            while (_position < text.Length && char.IsWhiteSpace(text[_position]))
                _position++;

            return _position < text.Length ? text[_position] : '\0';
        }

        private bool Take(char expected)
        {
            if (Peek() != expected)
                return false;

            _position++;
            return true;
        }

        private FormatException Error(string message) =>
            new($"{message} at position {_position + 1}.");
    }
}