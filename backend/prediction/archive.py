"""Historical headline features. Retain aggregates only, never forward-fill from future days."""
from datetime import timedelta
from email.utils import parsedate_to_datetime
import re
import xml.etree.ElementTree as ET

import requests
from vaderSentiment.vaderSentiment import SentimentIntensityAnalyzer

from prediction.tracking import IST

analyzer = SentimentIntensityAnalyzer()
analyzer.lexicon.update(dict(surges=2, gains=1.5, falls=-1.5, plunges=-2, downgrade=-2, upgrade=2))
EVENT = re.compile(r'\b(earnings|results|dividend|merger|acquisition|buyback|order|stake|profit|loss|guidance)\b', re.I)


def headlines(name, start, end):
    response = requests.get("https://news.google.com/rss/search", timeout=8, params={
        "q": f'"{name}" stock after:{start-timedelta(days=1)} before:{end}',
        "hl":"en-IN", "gl":"IN", "ceid":"IN:en"})
    response.raise_for_status()
    for item in ET.fromstring(response.content).findall(".//item"):
        title = item.findtext("title", "").rsplit(" - ", 1)[0].strip()
        stamp = item.findtext("pubDate")
        if title and stamp:
            day = parsedate_to_datetime(stamp).astimezone(IST).date()
            if start <= day < end:
                yield day, title


def aggregate(items):
    daily = {}
    for day, title in sorted(set(items)):
        row = daily.setdefault(str(day), [0, 0., 0])
        row[0] += 1
        row[1] += analyzer.polarity_scores(title)["compound"]
        row[2] += int(bool(EVENT.search(title)))
    return daily


def prior_news(daily, day):
    # Some RSS publication times have date-only precision. Wait until the next IST session.
    rows = [daily.get(str(day-timedelta(days=i)), (0, 0., 0)) for i in (1, 2, 3)]
    n, sentiment, events = map(sum, zip(*rows))
    return sentiment / max(n, 1), events / max(n, 1), min(n, 12) / 12
