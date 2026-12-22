FROM node:22.19.0-trixie

# libvips-tools: vipsthumbnail, used to generate the scaled images (needs libvips >= 8.15 for 'keep')
# libheif-plugin-aomenc: AV1 encoder (libaom) so libvips can write AVIF
# libheif-plugin-libde265: HEVC decoder so libvips can read HEIC/HEIF photos
RUN apt-get update && \
    apt-get install -y --no-install-recommends \
      libvips-tools \
      libheif-plugin-aomenc \
      libheif-plugin-libde265 && \
    rm -rf /var/lib/apt/lists/*

COPY ./entrypoint.sh /

WORKDIR /adventure

ENTRYPOINT [ "/entrypoint.sh" ]

CMD [ "/usr/local/bin/npm", "run", "dev", "--", "--host", "0.0.0.0" ]
