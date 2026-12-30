using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

namespace Jellyfin.Plugin.PhoneSubtitles;

/// <summary>
/// The code of each user who turned the plugin on. Kept out of the plugin configuration, because the
/// admin page saves that as a whole and could overwrite a code created while the page was open.
/// </summary>
public sealed class UserCodes
{
    private readonly object _lock = new();
    private Dictionary<Guid, string>? _codes;

    private static string FilePath => Path.Combine(Plugin.Instance!.DataFolderPath, "user-codes.json");

    public string? Get(Guid user)
    {
        lock (_lock)
        {
            return Load().GetValueOrDefault(user);
        }
    }

    /// <summary>Turns the user on, or replaces the code of one who already is.</summary>
    public string Create(Guid user)
    {
        lock (_lock)
        {
            var key = NewKey();
            Save(new Dictionary<Guid, string>(Load()) { [user] = key });
            return key;
        }
    }

    public void Remove(Guid user)
    {
        lock (_lock)
        {
            var codes = new Dictionary<Guid, string>(Load());
            if (codes.Remove(user))
            {
                Save(codes);
            }
        }
    }

    public Guid? FindUser(string key)
    {
        lock (_lock)
        {
            foreach (var (user, code) in Load())
            {
                if (Same(code, key))
                {
                    return user;
                }
            }

            return null;
        }
    }

    internal static string NewKey() => Convert.ToHexString(RandomNumberGenerator.GetBytes(16)).ToLowerInvariant();

    internal static bool Same(string a, string b) =>
        CryptographicOperations.FixedTimeEquals(Encoding.UTF8.GetBytes(a), Encoding.UTF8.GetBytes(b));

    private Dictionary<Guid, string> Load() => _codes ??= File.Exists(FilePath)
        ? JsonSerializer.Deserialize<Dictionary<Guid, string>>(File.ReadAllText(FilePath)) ?? []
        : [];

    private void Save(Dictionary<Guid, string> codes)
    {
        // Write beside the file and swap, so a crash can't leave half a file and lock everyone out.
        Directory.CreateDirectory(Path.GetDirectoryName(FilePath)!);
        var temp = FilePath + ".tmp";
        File.WriteAllText(temp, JsonSerializer.Serialize(codes));
        File.Move(temp, FilePath, true);
        _codes = codes;
    }
}
