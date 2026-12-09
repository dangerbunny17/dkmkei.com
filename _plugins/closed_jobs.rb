# Only build pages for open jobs. A job file with `open: false` (or no `open`)
# is dropped from the site, so its page does not exist and it is not in site.jobs.
Jekyll::Hooks.register :site, :post_read do |site|
  jobs = site.collections["jobs"]
  jobs.docs.select! { |doc| doc.data["open"] == true } if jobs
end
