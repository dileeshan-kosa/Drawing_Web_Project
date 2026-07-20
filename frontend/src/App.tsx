import React, { useState, useEffect, useRef } from 'react';
import { fabric } from 'fabric';
import './App.css';

interface ArchitecturalElement {
  label: 'wall' | 'door' | 'window' | string;
  bbox: [number, number, number, number]; // [y_min, x_min, y_max, x_max] (0 to 1000)
}


function App() {
  const [image, setImage] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [elements, setElements] = useState<ArchitecturalElement[]>([]);
  const [error, setError] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fabricCanvasRef = useRef<fabric.Canvas | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Initialize Fabric.js Canvas
  useEffect(() => {
    if (!canvasRef.current) return;

    // Destroy existing canvas
    if (fabricCanvasRef.current) {
      try {
        fabricCanvasRef.current.dispose();
      } catch (err) {
        console.warn('Error disposing canvas:', err);
      }
      fabricCanvasRef.current = null;
    }

    const canvasWidth = containerRef.current?.clientWidth || 600;
    const canvasHeight = 600;

    const fc = new fabric.Canvas(canvasRef.current, {
      width: canvasWidth,
      height: canvasHeight,
      backgroundColor: '#0f172a', // Slate 900 blueprint background
      selection: true,
    });

    fabricCanvasRef.current = fc;

    // Draw Grid Lines (Blueprint Style)
    drawGrid(fc, canvasWidth, canvasHeight);

    // Re-render when elements change
    renderElementsOnCanvas(elements);

    // Handle resize
    const handleResize = () => {
      if (!fabricCanvasRef.current || !containerRef.current) return;
      const newWidth = containerRef.current.clientWidth;
      fabricCanvasRef.current.setWidth(newWidth);
      
      // Redraw grid and elements
      fabricCanvasRef.current.clear();
      fabricCanvasRef.current.setBackgroundColor('#0f172a', () => {});
      drawGrid(fabricCanvasRef.current, newWidth, 600);
      renderElementsOnCanvas(elements);
    };

    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      try {
        fc.dispose();
      } catch (err) {
        console.warn('Error in canvas cleanup dispose:', err);
      }
      fabricCanvasRef.current = null;
    };
  }, [elements]);

  const drawGrid = (canvas: fabric.Canvas, width: number, height: number) => {
    const gridSize = 25;
    const strokeColor = 'rgba(51, 65, 85, 0.35)'; // Slate 700 with opacity

    // Vertical lines
    for (let i = 0; i < width; i += gridSize) {
      canvas.add(new fabric.Line([i, 0, i, height], {
        stroke: strokeColor,
        selectable: false,
        evented: false,
      }));
    }

    // Horizontal lines
    for (let i = 0; i < height; i += gridSize) {
      canvas.add(new fabric.Line([0, i, width, i], {
        stroke: strokeColor,
        selectable: false,
        evented: false,
      }));
    }
    canvas.renderAll();
  };

  const renderElementsOnCanvas = (items: ArchitecturalElement[]) => {
    const canvas = fabricCanvasRef.current;
    if (!canvas) return;

    const W = canvas.getWidth();
    const H = canvas.getHeight();

    items.forEach((item) => {
      const [y_min, x_min, y_max, x_max] = item.bbox;

      // Convert from normalized (0-1000) coordinates to screen pixels
      const left = (x_min / 1000) * W;
      const top = (y_min / 1000) * H;
      const rectWidth = ((x_max - x_min) / 1000) * W;
      const rectHeight = ((y_max - y_min) / 1000) * H;

      let fabricObj: fabric.Object;

      // Styling based on architectural category
      if (item.label.toLowerCase() === 'wall') {
        fabricObj = new fabric.Rect({
          left,
          top,
          width: rectWidth,
          height: rectHeight,
          fill: '#38bdf8', // Light blue fill
          stroke: '#0ea5e9', // Blue border
          strokeWidth: 2,
          opacity: 0.85,
          rx: 4,
          ry: 4,
        });
      } else if (item.label.toLowerCase() === 'door') {
        fabricObj = new fabric.Rect({
          left,
          top,
          width: rectWidth,
          height: rectHeight,
          fill: '#f59e0b', // Amber/Orange fill
          stroke: '#d97706', // Darker Amber
          strokeWidth: 2,
          opacity: 0.9,
          rx: 2,
          ry: 2,
        });
      } else if (item.label.toLowerCase() === 'window') {
        fabricObj = new fabric.Rect({
          left,
          top,
          width: rectWidth,
          height: rectHeight,
          fill: '#10b981', // Emerald green for windows
          stroke: '#059669',
          strokeWidth: 2,
          opacity: 0.75,
          rx: 2,
          ry: 2,
        });
      } else {
        // Fallback for custom or unknown items
        fabricObj = new fabric.Rect({
          left,
          top,
          width: rectWidth,
          height: rectHeight,
          fill: '#a855f7', // Purple
          stroke: '#9333ea',
          strokeWidth: 2,
          opacity: 0.8,
        });
      }

      // Add text label inside or near the bounding box
      const labelText = new fabric.Text(item.label.toUpperCase(), {
        left: left + 4,
        top: top + 4,
        fontSize: 10,
        fontFamily: 'system-ui',
        fontWeight: 'bold',
        fill: '#ffffff',
        backgroundColor: 'rgba(15, 23, 42, 0.75)',
        padding: 2,
        selectable: false,
        evented: false,
      });

      // Group elements together so they move and scale as one
      const group = new fabric.Group([fabricObj, labelText], {
        hasControls: true,
        hasBorders: true,
      });

      canvas.add(group);
    });

    canvas.renderAll();
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setImage(file);
      setPreviewUrl(URL.createObjectURL(file));
      setError(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!image) {
      setError('Please select a hand-drawn floor plan image first.');
      return;
    }

    setLoading(true);
    setError(null);

    const formData = new FormData();
    formData.append('image', image);

    try {
      const response = await fetch('http://localhost:3001/api/analyze', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Failed to analyze the drawing.');
      }

      const data = await response.json();
      
      // Expecting array format: [{ label: string, bbox: [y_min, x_min, y_max, x_max] }]
      if (Array.isArray(data)) {
        setElements(data);
      } else if (data.elements && Array.isArray(data.elements)) {
        setElements(data.elements);
      } else {
        throw new Error('Unexpected API response format. Expected an array of bounding boxes.');
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'An error occurred while connecting to the backend server.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="app-container">
      {/* Header */}
      <header className="app-header">
        <div className="header-logo">
          <div className="logo-icon">📐</div>
          <div>
            <h1>ArchSketch AI</h1>
            <p className="subtitle">Instant hand-drawn blueprint vectorization</p>
          </div>
        </div>
      </header>

      {/* Main Workspace split panel */}
      <main className="workspace">
        
        {/* Left Control Panel */}
        <section className="control-panel">
          <div className="card shadow">
            <h2>1. Upload Drawing</h2>
            <p className="card-description">
              Upload a clear photo or scan of your hand-drawn floor plan sketch.
            </p>

            <form onSubmit={handleSubmit} className="upload-form">
              <div className="file-drop-zone">
                <input
                  type="file"
                  id="fileInput"
                  accept="image/*"
                  onChange={handleImageChange}
                  className="file-input"
                />
                <label htmlFor="fileInput" className="file-label">
                  <div className="upload-icon">📤</div>
                  <span className="file-select-btn">Choose Image</span>
                  <span className="file-select-text">or drag and drop here</span>
                </label>
              </div>

              {previewUrl && (
                <div className="preview-container">
                  <p className="preview-title">Selected Sketch:</p>
                  <img src={previewUrl} alt="Sketch preview" className="image-preview" />
                </div>
              )}

              {error && <div className="error-message">⚠️ {error}</div>}

              <div className="button-group">
                <button
                  type="submit"
                  disabled={loading || !image}
                  className="btn btn-primary"
                >
                  {loading ? 'Analyzing with Gemini...' : 'Analyze Drawing'}
                </button>
              </div>
            </form>
          </div>

          <div className="card shadow legend-card">
            <h2>Blueprint Legend</h2>
            <div className="legend-items">
              <div className="legend-item">
                <span className="legend-color color-wall"></span>
                <span className="legend-label">Wall (Blue)</span>
              </div>
              <div className="legend-item">
                <span className="legend-color color-door"></span>
                <span className="legend-label">Door (Orange)</span>
              </div>
              <div className="legend-item">
                <span className="legend-color color-window"></span>
                <span className="legend-label">Window (Green)</span>
              </div>
            </div>
            <p className="legend-tip">
              💡 **Tip:** You can click, drag, resize, or rotate any detected shapes on the blueprint canvas to refine the layout.
            </p>
          </div>
        </section>

        {/* Right Blueprint Canvas Panel */}
        <section className="canvas-panel" ref={containerRef}>
          <div className="canvas-wrapper card shadow">
            <div className={`canvas-loading-overlay ${loading ? 'visible' : ''}`}>
              <div className="spinner"></div>
              <p>Processing with Architectural AI...</p>
              <p className="loading-sub">Detecting walls, doors, and windows</p>
            </div>
            <div style={{ position: 'relative' }}>
              <canvas ref={canvasRef} />
            </div>
          </div>

          {elements.length > 0 && (
            <div className="json-wrapper card shadow">
              <h3>Detected Layout Data (JSON)</h3>
              <pre className="json-display">
                {JSON.stringify(elements, null, 2)}
              </pre>
            </div>
          )}
        </section>

      </main>
    </div>
  );
}

export default App;
