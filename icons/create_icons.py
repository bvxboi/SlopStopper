from PIL import Image, ImageDraw

def create_icon(size):
    # Create image with blue background
    img = Image.new('RGB', (size, size), '#1DA1F2')
    draw = ImageDraw.Draw(img)
    
    # Draw red stop sign circle
    padding = int(size * 0.15)
    draw.ellipse([padding, padding, size-padding, size-padding], fill='#FF0000')
    
    # Draw white horizontal bar (make sure it's sized properly)
    bar_height = max(int(size * 0.15), 2)
    bar_y = int(size * 0.425)
    bar_padding = padding + max(int(size * 0.1), 2)
    
    if size > 20:  # Only draw bar for larger icons
        draw.rectangle([bar_padding, bar_y, size-bar_padding, bar_y + bar_height], fill='white')
    
    img.save(f'icon{size}.png')
    print(f'Created icon{size}.png')

create_icon(16)
create_icon(48)
create_icon(128)
