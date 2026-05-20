param(
  [string]$InputPath = "",
  [string]$OutputDir = "assets/coco-pet"
)

$ErrorActionPreference = "Stop"

Add-Type -AssemblyName System.Drawing

Add-Type -ReferencedAssemblies "System.Drawing" -TypeDefinition @"
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;

public static class CocoPoseGenerator
{
    public static void Generate(string inputPath, string outputPath, int x, int y, int w, int h, int canvas, int padding, int tolerance)
    {
        if (!File.Exists(inputPath)) throw new FileNotFoundException("Missing input: " + inputPath);
        string outputDir = Path.GetDirectoryName(outputPath);
        if (String.IsNullOrEmpty(outputDir)) throw new InvalidOperationException("Invalid output path: " + outputPath);
        using (var src = new Bitmap(inputPath))
        using (var crop = src.Clone(new Rectangle(x, y, w, h), PixelFormat.Format32bppArgb))
        {
            Color bg = EstimateBackground(crop);
            bool[,] isBg = FloodBackground(crop, bg, tolerance);
            Rectangle bounds = ForegroundBounds(isBg, crop.Width, crop.Height);
            if (bounds.Width <= 0 || bounds.Height <= 0)
            {
                throw new InvalidOperationException("No foreground found for " + outputPath);
            }

            using (var transparent = new Bitmap(crop.Width, crop.Height, PixelFormat.Format32bppArgb))
            {
                for (int py = 0; py < crop.Height; py++)
                {
                    for (int px = 0; px < crop.Width; px++)
                    {
                        Color c = crop.GetPixel(px, py);
                        if (isBg[px, py])
                        {
                            transparent.SetPixel(px, py, Color.FromArgb(0, c.R, c.G, c.B));
                        }
                        else
                        {
                            int alpha = EdgeAlpha(isBg, px, py, crop.Width, crop.Height);
                            transparent.SetPixel(px, py, Color.FromArgb(alpha, c.R, c.G, c.B));
                        }
                    }
                }

                using (var dest = new Bitmap(canvas, canvas, PixelFormat.Format32bppArgb))
                using (var g = Graphics.FromImage(dest))
                {
                    g.Clear(Color.Transparent);
                    g.CompositingMode = CompositingMode.SourceOver;
                    g.CompositingQuality = CompositingQuality.HighQuality;
                    g.InterpolationMode = InterpolationMode.HighQualityBicubic;
                    g.PixelOffsetMode = PixelOffsetMode.HighQuality;
                    g.SmoothingMode = SmoothingMode.HighQuality;

                    float scale = Math.Min((float)(canvas - padding * 2) / bounds.Width, (float)(canvas - padding * 2) / bounds.Height);
                    int dw = Math.Max(1, (int)Math.Round(bounds.Width * scale));
                    int dh = Math.Max(1, (int)Math.Round(bounds.Height * scale));
                    int dx = (canvas - dw) / 2;
                    int dy = canvas - padding - dh;

                    g.DrawImage(transparent, new Rectangle(dx, dy, dw, dh), bounds, GraphicsUnit.Pixel);
                    Directory.CreateDirectory(outputDir);
                    dest.Save(outputPath, ImageFormat.Png);
                }
            }
        }
    }

    private static Color EstimateBackground(Bitmap bmp)
    {
        long r = 0, g = 0, b = 0, count = 0;
        int step = Math.Max(1, Math.Min(bmp.Width, bmp.Height) / 28);
        for (int y = 0; y < bmp.Height; y += step)
        {
            for (int x = 0; x < bmp.Width; x += step)
            {
                if (x < step * 2 || y < step * 2 || x > bmp.Width - step * 3 || y > bmp.Height - step * 3)
                {
                    Color c = bmp.GetPixel(x, y);
                    r += c.R; g += c.G; b += c.B; count++;
                }
            }
        }
        if (count == 0) return Color.FromArgb(248, 242, 232);
        return Color.FromArgb((int)(r / count), (int)(g / count), (int)(b / count));
    }

    private static bool[,] FloodBackground(Bitmap bmp, Color bg, int tolerance)
    {
        int width = bmp.Width;
        int height = bmp.Height;
        bool[,] seen = new bool[width, height];
        Queue<Point> q = new Queue<Point>();

        Action<int, int> enqueue = (x, y) =>
        {
            if (x < 0 || y < 0 || x >= width || y >= height || seen[x, y]) return;
            if (!LooksLikeBackground(bmp.GetPixel(x, y), bg, tolerance)) return;
            seen[x, y] = true;
            q.Enqueue(new Point(x, y));
        };

        for (int x = 0; x < width; x++)
        {
            enqueue(x, 0);
            enqueue(x, height - 1);
        }
        for (int y = 0; y < height; y++)
        {
            enqueue(0, y);
            enqueue(width - 1, y);
        }

        int[] dx = new[] { 1, -1, 0, 0 };
        int[] dy = new[] { 0, 0, 1, -1 };
        while (q.Count > 0)
        {
            Point p = q.Dequeue();
            for (int i = 0; i < 4; i++) enqueue(p.X + dx[i], p.Y + dy[i]);
        }

        return seen;
    }

    private static bool LooksLikeBackground(Color c, Color bg, int tolerance)
    {
        int dr = c.R - bg.R;
        int dg = c.G - bg.G;
        int db = c.B - bg.B;
        double distance = Math.Sqrt(dr * dr + dg * dg + db * db);
        return distance <= tolerance;
    }

    private static Rectangle ForegroundBounds(bool[,] bg, int width, int height)
    {
        int minX = width, minY = height, maxX = -1, maxY = -1;
        for (int y = 0; y < height; y++)
        {
            for (int x = 0; x < width; x++)
            {
                if (!bg[x, y])
                {
                    if (x < minX) minX = x;
                    if (y < minY) minY = y;
                    if (x > maxX) maxX = x;
                    if (y > maxY) maxY = y;
                }
            }
        }
        if (maxX < minX || maxY < minY) return Rectangle.Empty;
        int grow = 4;
        minX = Math.Max(0, minX - grow);
        minY = Math.Max(0, minY - grow);
        maxX = Math.Min(width - 1, maxX + grow);
        maxY = Math.Min(height - 1, maxY + grow);
        return Rectangle.FromLTRB(minX, minY, maxX + 1, maxY + 1);
    }

    private static int EdgeAlpha(bool[,] bg, int x, int y, int width, int height)
    {
        int near = 0;
        for (int yy = -1; yy <= 1; yy++)
        {
            for (int xx = -1; xx <= 1; xx++)
            {
                if (xx == 0 && yy == 0) continue;
                int nx = x + xx;
                int ny = y + yy;
                if (nx < 0 || ny < 0 || nx >= width || ny >= height || bg[nx, ny]) near++;
            }
        }
        if (near >= 5) return 190;
        if (near >= 2) return 225;
        return 255;
    }
}
"@

if ([string]::IsNullOrWhiteSpace($InputPath)) {
  $InputPath = (Get-ChildItem -LiteralPath "coco" -Filter "ChatGPT Image*.png" |
    Where-Object { $_.Name -like "*03_46_18.png" } |
    Select-Object -First 1).FullName
}
if ([string]::IsNullOrWhiteSpace($InputPath)) {
  throw "Could not find the kitten design image in coco/."
}
$resolvedInput = [System.IO.Path]::GetFullPath($InputPath)
New-Item -ItemType Directory -Force -Path $OutputDir | Out-Null
$resolvedOutputDir = [System.IO.Path]::GetFullPath((Join-Path (Get-Location).Path $OutputDir))
Write-Host "Input $resolvedInput"

$poses = @(
  @{ Name = "pose-front.png"; X = 48; Y = 870; W = 250; H = 305; Padding = 18; Tolerance = 28 },
  @{ Name = "pose-loaf.png"; X = 800; Y = 42; W = 330; H = 335; Padding = 22; Tolerance = 32 },
  @{ Name = "pose-belly.png"; X = 780; Y = 395; W = 410; H = 430; Padding = 16; Tolerance = 28 },
  @{ Name = "pose-small-front.png"; X = 48; Y = 870; W = 250; H = 305; Padding = 18; Tolerance = 28 },
  @{ Name = "pose-side.png"; X = 325; Y = 870; W = 270; H = 305; Padding = 16; Tolerance = 32 },
  @{ Name = "pose-back.png"; X = 620; Y = 860; W = 300; H = 315; Padding = 16; Tolerance = 32 },
  @{ Name = "pose-crouch.png"; X = 928; Y = 870; W = 285; H = 285; Padding = 18; Tolerance = 32 }
)

foreach ($pose in $poses) {
  $out = Join-Path $resolvedOutputDir $pose.Name
  Write-Host "Generating $out"
  [CocoPoseGenerator]::Generate($resolvedInput, $out, [int]$pose.X, [int]$pose.Y, [int]$pose.W, [int]$pose.H, 280, [int]$pose.Padding, [int]$pose.Tolerance)
  Write-Host "Generated $out"
}
