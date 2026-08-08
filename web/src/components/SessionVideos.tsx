import VideoEmbed from './VideoEmbed';

interface VideoItem {
  id: number | string;
  name: string;
  video_url: string;
}

interface SessionVideosProps {
  exercises: VideoItem[];
}

function SessionVideos({ exercises }: SessionVideosProps) {
  const withVideos = exercises.filter((ex) => ex.video_url);
  if (withVideos.length === 0) return null;

  return (
    <div className="session-videos">
      <h2>Reference videos</h2>
      <div className="exercise-grid">
        {withVideos.map((ex) => (
          <div key={ex.id} className="exercise-log">
            <span className="exercise-name">{ex.name}</span>
            <VideoEmbed url={ex.video_url} />
          </div>
        ))}
      </div>
    </div>
  );
}

export default SessionVideos;
