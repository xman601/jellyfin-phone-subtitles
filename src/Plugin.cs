using MediaBrowser.Common.Configuration;
using MediaBrowser.Common.Plugins;
using MediaBrowser.Controller;
using MediaBrowser.Controller.Plugins;
using MediaBrowser.Model.Plugins;
using MediaBrowser.Model.Serialization;
using Microsoft.AspNetCore.Hosting;
using Microsoft.Extensions.DependencyInjection;

namespace Jellyfin.Plugin.PhoneSubtitles;

public class PluginConfiguration : BasePluginConfiguration
{
    /// <summary>Whether the household code works. It follows every user's playback, not only that of users who turned the plugin on.</summary>
    public bool HouseholdCodeEnabled { get; set; } = true;

    /// <summary>Secret carried by the household link. Anyone who has it can read what is playing and its subtitles.</summary>
    public string JoinKey { get; set; } = string.Empty;

    /// <summary>Address phones should open, e.g. http://192.168.1.10:8096. Empty = the address the admin is using.</summary>
    public string PhoneAddress { get; set; } = string.Empty;

    /// <summary>Hide playback away from the home network from the household code.</summary>
    public bool LocalPlaybackOnly { get; set; } = true;
}

public class Plugin : BasePlugin<PluginConfiguration>, IHasWebPages
{
    public Plugin(IApplicationPaths paths, IXmlSerializer xml)
        : base(paths, xml)
    {
        Instance = this;
        if (string.IsNullOrWhiteSpace(Configuration.JoinKey))
        {
            Configuration.JoinKey = UserCodes.NewKey();
            SaveConfiguration();
        }
    }

    public static Plugin? Instance { get; private set; }

    public override string Name => "Phone Subtitles";

    public override string Description => "Follow along with subtitles on your phone while the TV stays clean.";

    public override Guid Id => Guid.Parse("b0d7a3c4-52a1-4e0e-9d0b-6f2f0c1c7e85");

    public IEnumerable<PluginPageInfo> GetPages() =>
    [
        new PluginPageInfo { Name = Name, EmbeddedResourcePath = "Web/config.html", EnableInMainMenu = true, MenuIcon = "subtitles" }
    ];
}

public class ServiceRegistrator : IPluginServiceRegistrator
{
    public void RegisterServices(IServiceCollection services, IServerApplicationHost applicationHost)
    {
        services.AddSingleton<IStartupFilter, ProfileLink>();
        services.AddSingleton<UserCodes>();
        services.AddSingleton<CueLoader>();
        services.AddSingleton<PlaybackTracker>();
        services.AddHostedService(sp => sp.GetRequiredService<PlaybackTracker>());
    }
}
