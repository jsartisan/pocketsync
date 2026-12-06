import { GameDetails } from '@/widgets/game-details/ui/GameDetails';

export type GamePageProps = {
  romId: string;
};

export function GamePage({ romId }: GamePageProps) {
  return <GameDetails key={romId} romId={romId} />;
}
