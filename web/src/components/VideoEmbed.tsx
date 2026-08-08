import { getYouTubeEmbedUrl } from '../lib/youtube';

interface VideoEmbedProps {
  url: string;
}

function VideoEmbed({ url }: VideoEmbedProps) {
  if (!url) return null;

  const embedUrl = getYouTubeEmbedUrl(url);
  if (!embedUrl) {
    return (
      <a href={url} target="_blank" rel="noreferrer">
        Watch reference video
      </a>
    );
  }

  return (
    <div className="video-embed">
      <iframe
        src={embedUrl}
        title="Exercise reference video"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
        allowFullScreen
      />
    </div>
  );
}

export default VideoEmbed;
