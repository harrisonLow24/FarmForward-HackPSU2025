import { useCallback, useEffect, useRef, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Badge } from './ui/badge';
import { Progress } from './ui/progress';
import { Button } from './ui/button';
import { Brain, RefreshCw, Sprout } from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { Plot } from '@/types/farm';
import { getCropRecommendations, MLParameters, CropPrediction } from '@/lib/cropRecommendation';

interface MLCropRecommendationsProps {
  plot: Plot;
  onCropSelect?: (crop: string) => Promise<void>;
}
export function MLCropRecommendations({ plot, onCropSelect }: MLCropRecommendationsProps) {
  const [predictions, setPredictions] = useState<CropPrediction[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectingCrop, setSelectingCrop] = useState<string | null>(null);
  const activeRequest = useRef<AbortController | null>(null);

  const refresh = useCallback(async () => {
    activeRequest.current?.abort();
    const controller = new AbortController();
    activeRequest.current = controller;
    setLoading(true);
    setError(null);
    const params: MLParameters = {
      temperature: plot.temperature,
      humidity: plot.humidity,
      ph: plot.ph,
      rainfall: plot.rainfall,
    };
    try {
      const result = await getCropRecommendations(params, controller.signal);
      if (!controller.signal.aborted) setPredictions(result);
    } catch (caught) {
      if (!controller.signal.aborted) {
        setPredictions([]);
        setError(caught instanceof Error ? caught.message : 'Unable to fetch predictions.');
      }
    } finally {
      if (activeRequest.current === controller) setLoading(false);
    }
  }, [plot.temperature, plot.humidity, plot.ph, plot.rainfall]);

  useEffect(() => {
    void refresh();
    return () => activeRequest.current?.abort();
  }, [refresh]);

  const selectCrop = async (crop: string) => {
    if (!onCropSelect) return;
    setSelectingCrop(crop);
    try {
      await onCropSelect(crop);
      toast({ title: 'Crop Selected', description: `${crop} is now selected for this plot.` });
    } catch {
      toast({ title: 'Error', description: 'Could not update the selected crop.', variant: 'destructive' });
    } finally {
      setSelectingCrop(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold mb-2 flex items-center gap-2">
            <Brain className="w-6 h-6 text-primary" /> ML Crop Recommendations
          </h2>
          <p className="text-muted-foreground">
            Predictions from the trained Python Random Forest model based on your plot data.
          </p>
        </div>
        <Button onClick={() => void refresh()} disabled={loading} variant="outline" size="sm">
          <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </Button>
      </div>
      <Card className="bg-muted/50">
        <CardHeader>
          <CardTitle className="text-lg">Environmental Inputs</CardTitle>
          <CardDescription>Measurements sent to the Python model</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div><p className="text-sm text-muted-foreground">Temperature</p><p className="font-medium">{plot.temperature} °C</p></div>
          <div><p className="text-sm text-muted-foreground">Humidity</p><p className="font-medium">{plot.humidity}%</p></div>
          <div><p className="text-sm text-muted-foreground">Soil pH</p><p className="font-medium">{plot.ph}</p></div>
          <div><p className="text-sm text-muted-foreground">Rainfall</p><p className="font-medium">{plot.rainfall} mm</p></div>
        </CardContent>
      </Card>
      {error && (
        <Card><CardContent className="pt-6"><p role="alert" className="text-sm text-destructive">{error}</p>
          <p className="mt-2 text-sm text-muted-foreground">Check the Python ML API and retry.</p>
        </CardContent></Card>
      )}
      {loading ? (
        <Card><CardContent className="py-8 text-sm text-muted-foreground">Loading model predictions...</CardContent></Card>
      ) : predictions.length > 0 ? (
        <div className="grid gap-4 md:grid-cols-2">
          {predictions.map((prediction, index) => {
            const percent = Math.round(prediction.confidence * 100);
            return (
              <Card key={prediction.crop} className={index === 0 ? 'ring-2 ring-primary/20' : ''}>
                <CardHeader>
                  <div className="flex justify-between items-center gap-2">
                    <CardTitle className="flex items-center gap-2 capitalize">
                      <Sprout className="w-5 h-5 text-primary" />{prediction.crop}
                    </CardTitle>
                    {index === 0 && <Badge variant="default">Top prediction</Badge>}
                  </div>
                  <CardDescription>Model probability: {percent}%</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <Progress value={percent} />
                  {onCropSelect && (
                    <Button
                      className="w-full"
                      onClick={() => void selectCrop(prediction.crop)}
                      disabled={selectingCrop === prediction.crop ||
                        plot.currentCrop?.toLowerCase() === prediction.crop.toLowerCase()}
                      variant={plot.currentCrop?.toLowerCase() === prediction.crop.toLowerCase() ? 'outline' : 'default'}
                    >
                      {plot.currentCrop?.toLowerCase() === prediction.crop.toLowerCase()
                        ? 'Currently Selected'
                        : selectingCrop === prediction.crop ? 'Selecting...' : 'Select This Crop'}
                    </Button>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : !error && (
        <Card><CardContent className="py-8 text-sm text-muted-foreground">No recommendations returned.</CardContent></Card>
      )}
      <p className="text-xs text-muted-foreground">
        Probabilities are model estimates, not guaranteed crop outcomes.
      </p>
    </div>
  );
}
